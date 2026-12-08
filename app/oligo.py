"""
A primer's sequence, and what can be worked out from it.

Melting temperature as OligoCalc 3.19 gives it (Kibbe 2007, Nucleic Acids Res 35:W43-W46), the
calculator the lab checks against, and as the Sequence Editor gives it by default: nearest-neighbour
values of Sugimoto et al. (1996), 3.4 kcal/mol initiation taken from the enthalpy, the primer at its
full concentration, 7.21 ln[Na+] for salt, no magnesium or dNTPs, at 50 nM primer and 50 mM Na+, in
whole degrees. Written from the published method, not copied. A degenerate primer (IUPAC codes beyond
A, C, G, T) gets the simpler salt-adjusted formula instead, counting S as G/C and W as A/T.
"""

import math
import re
from typing import Dict, Optional

IUPAC = set('ACGTRYSWKMBDHVN')
# Sugimoto et al. (1996), as OligoCalc lists them: per stack, -dH (kcal/mol) and -dS (cal/K/mol).
NN = {
    'AA': (8.0, 21.9), 'TT': (8.0, 21.9), 'AT': (5.6, 15.2), 'TA': (6.6, 18.4),
    'CA': (8.2, 21.0), 'TG': (8.2, 21.0), 'GT': (9.4, 25.5), 'AC': (9.4, 25.5),
    'CT': (6.6, 16.4), 'AG': (6.6, 16.4), 'GA': (8.8, 23.5), 'TC': (8.8, 23.5),
    'CG': (11.8, 29.0), 'GC': (10.5, 26.4), 'GG': (10.9, 28.4), 'CC': (10.9, 28.4),
}
TM_METHOD = 'nearest neighbour as OligoCalc 3.19 (Sugimoto 1996), 50 nM primer, 50 mM Na⁺, Mg²⁺ not included'
TM_METHOD_DEGENERATE = 'salt-adjusted formula (degenerate primer), 50 mM Na⁺'


def clean(sequence: str) -> str:
    """A primer as letters only, upper case: 5' to 3', spaces and dashes gone."""
    s = re.sub(r'[\s\-]', '', (sequence or '').upper())
    s = re.sub(r"^5'?|3'?$", '', s)
    if not s:
        raise ValueError('A primer needs a sequence')
    bad = sorted(set(s) - IUPAC)
    if bad:
        raise ValueError(f'Not a DNA letter: {"".join(bad)} (write modifications in their own field)')
    if len(s) > 300:
        raise ValueError('Longer than 300 nt: is this a primer?')
    return s


def gc(sequence: str) -> float:
    s = sequence.upper()
    strong = sum(s.count(c) for c in 'GCS') + 0.5 * sum(s.count(c) for c in 'RYKMBDHVN')
    return round(100 * strong / len(s), 1) if s else 0.0


def tm(sequence: str, na_mm: float = 50.0, primer_nm: float = 50.0) -> Optional[float]:
    s = sequence.upper()
    if len(s) < 8:
        return None
    if set(s) - set('ACGT'):
        # Degenerate: salt-adjusted basic formula.
        return round(81.5 + 16.6 * math.log10(na_mm / 1000) + 0.41 * gc(s) - 600 / len(s), 1)
    dh = sum(NN[s[i:i + 2]][0] for i in range(len(s) - 1))
    ds = sum(NN[s[i:i + 2]][1] for i in range(len(s) - 1))
    t = 1000 * (dh - 3.4) / (ds + 1.987 * math.log(1 / (primer_nm * 1e-9))) - 272.9 + 7.21 * math.log(na_mm / 1000)
    return int(math.floor(t + 0.5))         # whole degrees, rounded as OligoCalc rounds


def describe(sequence: str) -> Dict:
    degenerate = bool(set(sequence.upper()) - set('ACGT'))
    return {'length': len(sequence), 'gc': gc(sequence), 'tm': tm(sequence),
            'tm_method': TM_METHOD_DEGENERATE if degenerate else TM_METHOD}
