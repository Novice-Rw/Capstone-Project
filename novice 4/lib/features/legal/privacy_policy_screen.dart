// Novice — CPR-AI Coach
// GNU General Public License v3.0
// Copyright (C) 2024 Jean Robert Gatwaza — African Leadership University
//
// privacy_policy_screen.dart — the privacy policy every Novice user sees.
//
// Rewritten November 2026. The previous version described a research pilot:
// enrolling as a participant, data held by a principal researcher and
// supervisor, retention under ALU data-management policy, and an ethics
// approval code. None of that is true of the product any more, and a policy
// that describes the wrong processing is worse than none — it tells people
// their data is handled by a university study when it is handled by a
// company and read by their employer.
//
// What replaced it says the two things the old one never did: an
// organisation that invited you sees your scores as soon as you record
// them, and the lawful basis for that is the contract with that
// organisation rather than your consent.

import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import '../../core/theme/app_theme.dart';

class PrivacyPolicyScreen extends StatelessWidget {
  const PrivacyPolicyScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AppTheme.bg,
      appBar: AppBar(
        title: const Text('Privacy Policy'),
        backgroundColor: AppTheme.surface,
        leading: IconButton(
          icon: const Icon(Icons.arrow_back_ios_rounded),
          onPressed: () => context.pop(),
        ),
      ),
      body: SingleChildScrollView(
        padding: const EdgeInsets.all(24),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            _label(context, 'PRIVACY POLICY — APPLIES TO ALL NOVICE USERS'),
            const SizedBox(height: 4),
            Text(
              'Last updated: November 2026',
              style: Theme.of(context)
                  .textTheme
                  .bodyMedium
                  ?.copyWith(fontSize: 11),
            ),
            const SizedBox(height: 16),

            _infoCard(
              context,
              Icons.info_outline_rounded,
              '1. What Novice Is',
              'Novice is a browser-based first-aid training aid. It watches '
                  'your technique through your device camera and scores it. '
                  'It is a training tool, not a clinical or diagnostic device, '
                  'and it is not a substitute for certified first-aid training '
                  'or professional medical advice. In a real emergency, call '
                  'official emergency services first.',
            ),
            _infoCard(
              context,
              Icons.videocam_off_outlined,
              '2. The camera, and what leaves your device',
              'Pose detection runs entirely inside your browser. Only numeric '
                  'body-landmark coordinates — never an image, video frame or '
                  'clip — are produced, and they are used to classify your '
                  'technique. No video or image of you is ever recorded, '
                  'stored or transmitted. What is kept is a summary of the '
                  'session: how long you practised, your compression rate and '
                  'depth, the score, and which faults the model observed.',
            ),
            _infoCard(
              context,
              Icons.business_outlined,
              '3. If an organisation invited you',
              'Novice is sold to organisations — an employer, a training '
                  'provider or a school — who invite the people they train. '
                  'If you joined through one, the trainers and owners of that '
                  'organisation can see your sessions and your scores, as '
                  'soon as you record them. There is no separate approval '
                  'step: being on their roster is what grants it, which is '
                  'why this is stated when you sign up and again here.\n\n'
                  'A session stays attached to the organisation you trained '
                  'with. If you leave, they keep the record of what you '
                  'proved while you were there, and you keep yours; they see '
                  'nothing you do afterwards somewhere else.',
            ),
            _infoCard(
              context,
              Icons.gavel_outlined,
              '4. Legal basis',
              'Data handling is governed by Rwanda\'s Law No. 058/2021 '
                  'relating to the protection of personal data and privacy. '
                  'Where you practise on your own, the basis is your consent, '
                  'given on the screen before the camera starts. Where an '
                  'organisation has invited you, the basis is the contract '
                  'between Novice and that organisation and its legitimate '
                  'interest in knowing who on its staff can respond — not '
                  'your consent, which is why you are told plainly rather '
                  'than asked to agree.',
            ),
            _infoCard(
              context,
              Icons.lock_outline_rounded,
              '5. Where it is stored, and who can reach it',
              'Session summaries are stored in an access-controlled Supabase '
                  'project, consistent with the African Union Malabo '
                  'Convention on Cyber Security and Personal Data Protection, '
                  'which Rwanda has ratified. Access is enforced by '
                  'row-level security in the database rather than by the '
                  'application: you can read your own sessions, the staff of '
                  'an organisation can read sessions recorded under it, and '
                  'Novice staff can reach records across organisations for '
                  'support and billing. Nobody else can, including with the '
                  'public key this site ships.',
            ),
            _infoCard(
              context,
              Icons.schedule_outlined,
              '6. How long it is kept',
              'Session summaries are kept while your account exists, because '
                  'they are the record of what you can do and they expire on '
                  'their own — a competence score ages rather than lasting '
                  'forever. Delete your account and they go with it. You may '
                  'ask for earlier deletion at any time.',
            ),
            _infoCard(
              context,
              Icons.exit_to_app_rounded,
              '7. Your rights',
              'You may ask for a copy of, or the deletion of, any data '
                  'associated with your sessions at any time, without giving '
                  'a reason. Deleting data an organisation relies on may mean '
                  'they can no longer show you were trained, so we will tell '
                  'you what is affected before acting. Write to '
                  'noviceafrica@gmail.com.',
            ),
            _infoCard(
              context,
              Icons.groups_outlined,
              '8. A limitation worth knowing',
              'The pose-classification model was trained on a single '
                  'lab-collected dataset without documented demographic '
                  'diversity. Technique feedback has not been independently '
                  'validated across skin tones and body types, and stratified '
                  'evaluation is a planned next step. This is disclosed here, '
                  'consistent with WHO and UNESCO guidance on AI fairness, '
                  'because you are entitled to know what the thing scoring '
                  'you has and has not been tested on.',
            ),
            _infoCard(
              context,
              Icons.description_outlined,
              '9. Open-source licence',
              'Novice is free software distributed under the GNU General '
                  'Public License v3.0. Source code is available at '
                  'github.com/Novice-Rw/Capstone-Project. The licence governs '
                  'use and redistribution of the code, separately from how '
                  'your data is handled, which is covered by this policy.',
            ),
            const SizedBox(height: 12),
            Text(
              'Questions about this policy: noviceafrica@gmail.com.',
              style: Theme.of(context)
                  .textTheme
                  .bodyMedium
                  ?.copyWith(fontSize: 11, height: 1.6),
            ),
          ],
        ),
      ),
    );
  }

  Widget _label(BuildContext context, String t) =>
      Text(t, style: Theme.of(context).textTheme.labelSmall);

  Widget _infoCard(
    BuildContext context,
    IconData icon,
    String title,
    String body,
  ) =>
      Container(
        margin: const EdgeInsets.only(bottom: 12),
        padding: const EdgeInsets.all(14),
        decoration: BoxDecoration(
          color: AppTheme.card,
          borderRadius: BorderRadius.circular(10),
          border: Border.all(color: AppTheme.border),
        ),
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Icon(icon, color: AppTheme.accent, size: 20),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(title, style: Theme.of(context).textTheme.titleMedium),
                  const SizedBox(height: 4),
                  Text(
                    body,
                    style: Theme.of(context)
                        .textTheme
                        .bodyMedium
                        ?.copyWith(height: 1.5),
                  ),
                ],
              ),
            ),
          ],
        ),
      );
}