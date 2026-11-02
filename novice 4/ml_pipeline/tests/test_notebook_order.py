#!/usr/bin/env python3
"""Static check: does the notebook run top to bottom?

v2 shipped a cell that used WEB_DIR twenty cells before WEB_DIR was defined,
so a clean run raised NameError. Nothing caught it because the saved outputs
came from an out-of-order session. This walks the cells in order, tracks which
names exist after each one, and reports any name used before it is bound.

Run: python3 tests/test_notebook_order.py [notebook.ipynb]
"""
import ast, builtins, json, sys
from pathlib import Path

NB = Path(sys.argv[1]) if len(sys.argv) > 1 else \
    Path(__file__).resolve().parent.parent / 'CPR_Coach_Training_v3.ipynb'

# Names Colab/IPython provide, plus ones bound by magics we can't parse.
AMBIENT = {'get_ipython', 'display', 'In', 'Out', '_', '__'}


class Binder(ast.NodeVisitor):
    """Collect every name a module-level statement binds."""

    def __init__(self):
        self.bound = set()

    def visit_FunctionDef(self, n):
        self.bound.add(n.name)

    visit_AsyncFunctionDef = visit_FunctionDef

    def visit_ClassDef(self, n):
        self.bound.add(n.name)

    def visit_Import(self, n):
        for a in n.names:
            self.bound.add(a.asname or a.name.split('.')[0])

    def visit_ImportFrom(self, n):
        for a in n.names:
            self.bound.add(a.asname or a.name)

    def visit_Assign(self, n):
        for t in n.targets:
            self._bind(t)
        self.generic_visit(n)

    def visit_AnnAssign(self, n):
        self._bind(n.target)
        self.generic_visit(n)

    def visit_AugAssign(self, n):
        self._bind(n.target)
        self.generic_visit(n)

    def visit_For(self, n):
        self._bind(n.target)
        self.generic_visit(n)

    def visit_With(self, n):
        for it in n.items:
            if it.optional_vars is not None:
                self._bind(it.optional_vars)
        self.generic_visit(n)

    def visit_ExceptHandler(self, n):
        if n.name:
            self.bound.add(n.name)
        self.generic_visit(n)

    def visit_comprehension(self, n):
        self._bind(n.target)
        self.generic_visit(n)

    def _bind(self, t):
        if isinstance(t, ast.Name):
            self.bound.add(t.id)
        elif isinstance(t, (ast.Tuple, ast.List)):
            for e in t.elts:
                self._bind(e)
        elif isinstance(t, ast.Starred):
            self._bind(t.value)


def used_names(tree):
    return {n.id for n in ast.walk(tree)
            if isinstance(n, ast.Name) and isinstance(n.ctx, ast.Load)}


def main():
    nb = json.loads(NB.read_text())
    known = set(dir(builtins)) | AMBIENT
    problems = []

    for i, cell in enumerate(nb['cells']):
        if cell['cell_type'] != 'code':
            continue
        src = ''.join(cell['source'])
        # strip IPython magics / shell escapes, which are not valid Python
        src = '\n'.join('' if l.lstrip().startswith(('!', '%')) else l
                        for l in src.splitlines())
        try:
            tree = ast.parse(src)
        except SyntaxError as e:
            problems.append((i, 'SyntaxError line {}: {}'.format(e.lineno, e.msg)))
            continue

        binder = Binder()
        for stmt in tree.body:
            binder.visit(stmt)
        # names bound anywhere inside functions are local; collect them too so
        # we do not flag a function's own parameters or locals
        local = set()
        for n in ast.walk(tree):
            if isinstance(n, (ast.FunctionDef, ast.AsyncFunctionDef, ast.Lambda)):
                a = n.args
                for arg in (a.posonlyargs + a.args + a.kwonlyargs +
                            ([a.vararg] if a.vararg else []) +
                            ([a.kwarg] if a.kwarg else [])):
                    local.add(arg.arg)
                b = Binder()
                for sub in ast.walk(n):
                    b.visit(sub)
                local |= b.bound
            if isinstance(n, (ast.ListComp, ast.SetComp, ast.DictComp, ast.GeneratorExp)):
                for gen in n.generators:
                    b = Binder()
                    b._bind(gen.target)
                    local |= b.bound

        undefined = used_names(tree) - known - binder.bound - local
        for u in sorted(undefined):
            problems.append((i, 'uses {!r} before it is defined'.format(u)))

        known |= binder.bound

    print('notebook : {}'.format(NB.name))
    print('code cells: {}'.format(
        sum(1 for c in nb['cells'] if c['cell_type'] == 'code')))
    if problems:
        print('\nFAIL — {} problem(s):'.format(len(problems)))
        for i, msg in problems:
            print('  cell {:>2}: {}'.format(i, msg))
        return 1
    print('\nPASS — every name is bound before use; the notebook runs top to bottom.')
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
