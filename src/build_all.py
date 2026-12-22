"""Build every tool and write the HTML files in the root of the repository.

    python3 src/build_all.py                 # all the tools
    python3 src/build_all.py root-locus      # only the given ones

It only needs Python 3 (standard library).
"""
import os
import sys

from page import SRC, build_page

# tool -> block diagram of its help panel (see diagrams.py), or None
TOOLS = {
    'portal': None,
    'pid-loop-simulator': 'pid-loop-with-noise',
    'pid-response-explorer': 'pid-loop-with-transfer-function',
    'pid-antiwindup': 'pid-loop-with-antiwindup',
    'pid-tuning-rules': 'pid-loop',
    'laplace-3d-surface': None,
    'nonlinear-vs-linearized': None,
    's-plane-time-response': None,
    'routh-stability': 'gain-loop',
    'steady-state-error': None,
    'frequency-response': None,
    'nyquist-stability': None,
    'phase-margin-response': 'gain-loop-with-dead-time',
    'bode-controller-design': None,
    'angle-magnitude-conditions': None,
    'root-locus': 'gain-loop-with-controller',
}


def main():
    names = sys.argv[1:] or list(TOOLS)
    for name in names:
        output = 'index.html' if name == 'portal' else name + '.html'
        html = build_page(name, TOOLS[name])
        with open(os.path.join(os.path.dirname(SRC), output), 'w', encoding='utf-8', newline='\n') as f:
            f.write(html)
        print(f'{output:34s} ok')


if __name__ == '__main__':
    main()
