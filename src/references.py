"""Further reading at the end of the help panels: books and the chapters that go with each tool.

The references are the same in all the languages (English editions, APA style).
"""

# key -> (authors and year, title, edition or None, publisher, link or None)
BOOKS = {
    'astrom-hagglund': ('Åström, K. J., & Hägglund, T. (2006)', 'Advanced PID control', None, 'ISA', None),
    'astrom-murray': ('Åström, K. J., & Murray, R. M. (2021)', 'Feedback systems: An introduction for scientists and engineers',
                      '2nd ed.', 'Princeton University Press', 'https://fbsbook.org'),
    'franklin': ('Franklin, G. F., Powell, J. D., & Emami-Naeini, A. (2015)', 'Feedback control of dynamic systems', '7th ed.', 'Pearson', None),
    'hagglund': ('Hägglund, T. (2023)', 'Process control in practice', None, 'De Gruyter', 'https://doi.org/10.1515/9783111104959'),
    'nise': ('Nise, N. S. (2015)', 'Control systems engineering', '7th ed.', 'Wiley', None),
    'ogata': ('Ogata, K. (2010)', 'Modern control engineering', '5th ed.', 'Pearson', None),
}

# tool -> list of (book, chapters), in alphabetical order
REFERENCES = {
    'pid-loop-simulator': [('astrom-murray', [11]), ('hagglund', [3])],
    'pid-response-explorer': [('hagglund', [3]), ('ogata', [8])],
    'pid-antiwindup': [('astrom-hagglund', [3]), ('astrom-murray', [11])],
    'pid-tuning-rules': [('astrom-hagglund', [6, 7]), ('hagglund', [2, 4])],
    'laplace-3d-surface': [('franklin', [3]), ('nise', [2])],
    'nonlinear-vs-linearized': [('franklin', [9]), ('ogata', [2])],
    's-plane-time-response': [('nise', [4]), ('ogata', [5])],
    'routh-stability': [('nise', [6]), ('ogata', [5])],
    'steady-state-error': [('nise', [7]), ('ogata', [5])],
    'frequency-response': [('franklin', [6]), ('ogata', [7])],
    'nyquist-stability': [('astrom-murray', [10]), ('ogata', [7])],
    'phase-margin-response': [('franklin', [6]), ('nise', [10])],
    'bode-controller-design': [('franklin', [6]), ('nise', [11])],
    'angle-magnitude-conditions': [('nise', [8]), ('ogata', [6])],
    'root-locus': [('franklin', [5]), ('ogata', [6])],
}


def reference(book, chapters):
    """One reference as HTML."""
    who, title, edition, publisher, link = BOOKS[book]
    chapter = ('Chapter ' if len(chapters) == 1 else 'Chapters ') + ' & '.join(map(str, chapters))
    details = f'{edition}, {chapter}' if edition else chapter
    url = f' <a href="{link}" target="_blank" rel="noopener">{link}</a>' if link else ''
    return f'{who}. <i>{title}</i> ({details}). {publisher}.{url}'


def further_reading(tool, title):
    """Last block of the help panel of a tool."""
    items = ''.join(f'<li>{reference(*entry)}</li>' for entry in REFERENCES[tool])
    return f'<div class="refs"><h3>{title}</h3><ul lang="en">{items}</ul></div>'
