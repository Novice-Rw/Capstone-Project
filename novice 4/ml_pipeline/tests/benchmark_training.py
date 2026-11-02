#!/usr/bin/env python3
"""Measure how long the full 7-model sweep will take on THIS machine.

Runs a few real training steps per architecture at the true input shape, then
extrapolates. Takes a couple of minutes and replaces guesswork with a number.

  python3 tests/benchmark_training.py                  # auto-detect device
  python3 tests/benchmark_training.py --cpu            # force CPU
  python3 tests/benchmark_training.py --windows 65000  # override dataset size

On Apple Silicon, compare both: tensorflow-metal's RNN kernels are frequently
SLOWER than the CPU for models this small, and four of the seven architectures
here are recurrent. If --cpu wins, set
    tf.config.set_visible_devices([], 'GPU')
at the top of Stage 1 before training.
"""
import argparse, json, time
import numpy as np

ap = argparse.ArgumentParser()
ap.add_argument('--windows', type=int, default=65000,
                help='total windows expected after Stage 4')
ap.add_argument('--batch', type=int, default=64)
ap.add_argument('--steps', type=int, default=12, help='timed steps per model')
ap.add_argument('--cpu', action='store_true', help='hide the GPU')
args = ap.parse_args()

import tensorflow as tf
if args.cpu:
    tf.config.set_visible_devices([], 'GPU')
from tensorflow import keras
from tensorflow.keras import layers

SEQ_LEN, N_FEATS, N_ERRORS = 60, 19, 13
EPOCHS = {'BiLSTM': 30, 'CNN_LSTM': 30, 'GRU': 35, 'TCN': 30,
          'Conv1D': 30, 'ST_Transformer': 40, 'CNN_BiLSTM': 30}

gpus = tf.config.list_physical_devices('GPU')
print('TensorFlow {}   GPU visible: {}'.format(tf.__version__, len(gpus)))
print('input {}x{}x{}  batch {}  assumed windows {:,}'.format(
    args.batch, SEQ_LEN, N_FEATS, args.batch, args.windows))

train_windows = int(args.windows * 0.70)
steps_per_epoch = max(1, train_windows // args.batch)
print('=> {:,} train windows, {:,} steps/epoch\n'.format(train_windows, steps_per_epoch))


def head(x, d=0.3):
    return layers.Dense(N_ERRORS, activation='sigmoid')(layers.Dropout(d)(x))


def inp():
    return layers.Input((SEQ_LEN, N_FEATS))


def bilstm():
    i = inp()
    x = layers.Bidirectional(layers.LSTM(64, return_sequences=True, dropout=.3))(i)
    x = layers.Bidirectional(layers.LSTM(32, dropout=.3))(x)
    return keras.Model(i, head(layers.Dense(64, activation='relu')(x)))


def cnn_lstm():
    i = inp()
    x = layers.Conv1D(64, 3, activation='relu', padding='same')(i)
    x = layers.Conv1D(64, 3, activation='relu', padding='same')(x)
    x = layers.MaxPooling1D(2)(x)
    x = layers.LSTM(64, dropout=.3)(x)
    return keras.Model(i, head(layers.Dense(64, activation='relu')(x)))


def gru():
    i = inp()
    x = layers.GRU(128, return_sequences=True, dropout=.4)(i)
    x = layers.GRU(64, return_sequences=True, dropout=.4)(x)
    x = layers.GRU(32, dropout=.4)(x)
    return keras.Model(i, head(layers.Dense(64, activation='relu')(x)))


def tcn():
    i = inp()
    x = i
    for d in [1, 2, 4, 8]:
        skip = x
        for _ in range(2):
            x = layers.Conv1D(64, 3, padding='causal', dilation_rate=d,
                              activation='relu')(x)
            x = layers.BatchNormalization()(x)
            x = layers.SpatialDropout1D(.2)(x)
        if skip.shape[-1] != 64:
            skip = layers.Conv1D(64, 1)(skip)
        x = layers.Add()([x, skip])
    x = layers.GlobalAveragePooling1D()(x)
    return keras.Model(i, head(layers.Dense(64, activation='relu')(x)))


def conv1d():
    i = inp()
    x = layers.Conv1D(64, 3, activation='relu', padding='same')(i)
    x = layers.SpatialDropout1D(.2)(x)
    x = layers.Conv1D(128, 3, activation='relu', padding='same')(x)
    x = layers.SpatialDropout1D(.2)(x)
    x = layers.MaxPooling1D(2)(x)
    x = layers.Conv1D(128, 3, activation='relu', padding='same')(x)
    x = layers.SpatialDropout1D(.2)(x)
    x = layers.GlobalMaxPooling1D()(x)
    return keras.Model(i, head(layers.Dense(64, activation='relu')(x)))


def transformer():
    i = inp()
    x = layers.Dense(64)(i)
    x = x + layers.Embedding(SEQ_LEN, 64)(tf.range(SEQ_LEN))
    for _ in range(2):
        a = layers.MultiHeadAttention(num_heads=4, key_dim=16)(x, x)
        x = layers.LayerNormalization()(x + layers.Dropout(.3)(a))
        f = layers.Dense(128, activation='relu')(x)
        f = layers.Dense(x.shape[-1])(f)
        x = layers.LayerNormalization()(x + layers.Dropout(.3)(f))
    x = layers.GlobalAveragePooling1D()(x)
    return keras.Model(i, head(layers.Dense(64, activation='relu')(x)))


def cnn_bilstm():
    i = inp()
    x = layers.Conv1D(64, 3, activation='relu', padding='same')(i)
    x = layers.Conv1D(128, 3, activation='relu', padding='same')(x)
    x = layers.MaxPooling1D(2)(x)
    x = layers.Bidirectional(layers.LSTM(64, return_sequences=True, dropout=.3))(x)
    x = layers.Bidirectional(layers.LSTM(32, dropout=.3))(x)
    return keras.Model(i, head(layers.Dense(64, activation='relu')(x)))


BUILDERS = {'BiLSTM': bilstm, 'CNN_LSTM': cnn_lstm, 'GRU': gru, 'TCN': tcn,
            'Conv1D': conv1d, 'ST_Transformer': transformer,
            'CNN_BiLSTM': cnn_bilstm}

xb = np.random.randn(args.batch, SEQ_LEN, N_FEATS).astype('float32')
yb = (np.random.rand(args.batch, N_ERRORS) < 0.2).astype('float32')

print('{:<16} {:>10} {:>11} {:>12} {:>12}'.format(
    'model', 'params', 'ms/step', 'min/epoch', 'total min'))
print('-' * 66)

rows, grand = [], 0.0
for name, build in BUILDERS.items():
    keras.backend.clear_session()
    m = build()
    m.compile(optimizer=keras.optimizers.Adam(5e-4), loss='binary_crossentropy')

    for _ in range(3):                      # warm-up / graph trace
        m.train_on_batch(xb, yb)

    t0 = time.perf_counter()
    for _ in range(args.steps):
        m.train_on_batch(xb, yb)
    ms = (time.perf_counter() - t0) / args.steps * 1000

    epoch_min = ms * steps_per_epoch / 1000 / 60
    total_min = epoch_min * EPOCHS[name]
    grand += total_min
    rows.append(dict(model=name, params=int(m.count_params()), ms_step=ms,
                     min_epoch=epoch_min, total_min=total_min))
    print('{:<16} {:>10,} {:>11.1f} {:>12.1f} {:>12.1f}'.format(
        name, m.count_params(), ms, epoch_min, total_min))

print('-' * 66)
print('{:<16} {:>46.1f} min'.format('FULL SWEEP', grand))
print('{:<16} {:>46.1f} h'.format('', grand / 60))
print('\nEarly stopping (patience 8) usually cuts this to 50-70%:')
print('  realistic range: {:.1f} - {:.1f} h'.format(grand / 60 * 0.5, grand / 60 * 0.75))

bytes_x = args.windows * SEQ_LEN * N_FEATS * 4
print('\nMemory: X is {:.2f} GB float32; peak during split+scale ~{:.2f} GB.'.format(
    bytes_x / 1024 ** 3, bytes_x * 3 / 1024 ** 3))

out = {'device': 'cpu' if args.cpu else ('gpu' if gpus else 'cpu'),
       'tf': tf.__version__, 'windows': args.windows, 'batch': args.batch,
       'steps_per_epoch': steps_per_epoch, 'models': rows,
       'total_minutes': grand}
with open('benchmark_training.json', 'w') as f:
    json.dump(out, f, indent=2)
print('\nwrote benchmark_training.json')
