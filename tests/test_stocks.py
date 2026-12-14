"""Lab Stocks: glycerol stocks and primers, their codes, and who sees them."""

import io
import sqlite3

PNG = b'\x89PNG\r\n\x1a\n' + b'\x00' * 64


def _ok(r, code=200):
    assert r.status_code == code, (r.status_code, r.get_json())
    return r.get_json()


def test_nothing_without_the_suite_saying_who_you_are(world):
    client = world['app'].test_client()
    assert client.get('/api/glycerol').status_code == 401
    assert client.get('/').status_code == 302
    assert client.get('/health').get_json()['status'] == 'healthy'


def test_a_glycerol_stock_for_a_confirmed_plasmid(as_user):
    ana = as_user('ana')
    made = _ok(ana.post('/api/glycerol', json={
        'plasmid_id': 'p1', 'plasmid_name': 'pGreen-35S-GFP', 'clone': '4', 'host': 'DH5α',
        'selection': 'kanamycin', 'location': 'Freezer -80 / box 2 / A3', 'source': 'sequencing'}), 201)['record']
    # The lab's code as the seed bank has it (GARD), and its own numbering.
    assert made['code'] == 'GARD-G-0001' and made['source'] == 'sequencing'
    assert _ok(ana.post('/api/glycerol', json={'plasmid_id': 'p1', 'plasmid_name': 'pGreen-35S-GFP', 'clone': '7'}), 201)['record']['code'] == 'GARD-G-0002'
    # Found by the plasmid it holds, by code and by name; and the others of the same plasmid.
    assert [g['clone'] for g in _ok(ana.get('/api/glycerol?plasmid=p1'))['glycerol']] == ['7', '4']
    detail = _ok(ana.get('/api/glycerol/gard-g-0001'))['record']
    assert detail['plasmid_name'] == 'pGreen-35S-GFP' and [s['code'] for s in detail['same_plasmid']] == ['GARD-G-0002']
    assert 'created GARD-G-0001 on confirming the plasmid by sequencing' in detail['changes'][0]['what']
    # Without a plasmid: an empty strain, or one whose plasmid is not in the editor's library.
    bare = _ok(ana.post('/api/glycerol', json={'host': 'GV3101', 'selection': 'rifampicin'}), 201)['record']
    assert bare['code'] == 'GARD-G-0003' and bare['plasmid_id'] == '' and bare['plasmid_name'] == ''
    assert _ok(ana.get('/api/glycerol/GARD-G-0003'))['record']['plasmid'] == {'state': 'unlinked'}
    named = _ok(ana.post('/api/glycerol', json={'plasmid_name': 'pSoup', 'host': 'GV3101'}), 201)['record']
    assert named['plasmid_name'] == 'pSoup' and named['plasmid_id'] == ''
    _ok(ana.put('/api/glycerol/GARD-G-0003', json={'plasmid_name': 'empty GV3101'}))
    assert _ok(ana.get('/api/glycerol/GARD-G-0003'))['record']['plasmid_name'] == 'empty GV3101'
    _ok(ana.put('/api/glycerol/GARD-G-0001', json={'status': 'used up'}))
    assert ana.put('/api/glycerol/GARD-G-0001', json={'status': 'lost'}).status_code == 400


def test_primers_with_their_tm_and_sequence_search(as_user):
    ana = as_user('ana')
    p = _ok(ana.post('/api/primers', json={'name': 'M13 fwd', 'sequence': "5'-gtaaaacgacggccagt-3'",
                                           'direction': 'forward', 'supplier': 'IDT', 'location': 'Primer box 1 / A1'}), 201)['record']
    assert p['code'] == 'GARD-O-0001' and p['sequence'] == 'GTAAAACGACGGCCAGT'
    assert p['length'] == 17 and p['gc'] == 52.9 and p['tm'] == 48, p['tm']   # as OligoCalc gives it
    assert 'OligoCalc' in p['tm_method']
    assert ana.post('/api/primers', json={'name': 'bad', 'sequence': 'ACGTXQ'}).status_code == 400
    assert ana.post('/api/primers', json={'name': '', 'sequence': 'ACGT'}).status_code == 400
    deg = _ok(ana.post('/api/primers', json={'name': 'degenerate', 'sequence': 'GAYTGGCARAARTTYGG'}), 201)['record']
    assert deg['tm'] is not None
    # By name, and by any piece of the sequence.
    assert [x['code'] for x in _ok(ana.get('/api/primers?q=M13'))['primers']] == ['GARD-O-0001']
    assert [x['code'] for x in _ok(ana.get('/api/primers?q=acg acg gcc'))['primers']] == ['GARD-O-0001']
    # Several at once, as from the editor's primer design.
    many = _ok(ana.post('/api/primers/many', json={'primers': [
        {'name': 'GFP-F', 'sequence': 'ATGGTGAGCAAGGGCGAG', 'direction': 'forward', 'target': 'pGreen-35S-GFP'},
        {'name': 'GFP-R', 'sequence': 'TTACTTGTACAGCTCGTCCATG', 'direction': 'reverse', 'target': 'pGreen-35S-GFP'}]}), 201)['primers']
    assert [m['code'] for m in many] == ['GARD-O-0003', 'GARD-O-0004']
    # The sequences for finding where they bind: in-stock primers only.
    _ok(ana.put('/api/primers/GARD-O-0002', json={'status': 'used up'}))
    assert {x['code'] for x in _ok(ana.get('/api/primers/sequences'))['primers']} == {'GARD-O-0001', 'GARD-O-0003', 'GARD-O-0004'}


def test_tm_calculation():
    from app import oligo
    # Values as published nearest-neighbour calculators give them (50 mM Na+, 250 nM).
    # OligoCalc 3.19's nearest-neighbour Tm at its defaults (50 nM primer, 50 mM Na+), as oligocalc.eu shows it.
    assert oligo.tm('GTAAAACGACGGCCAGT') == 48
    assert oligo.tm('ATGGTGAGCAAGGGCGAGGAG') == 59
    assert oligo.tm('ATGGCCCTTTCTGAAGGTATG') == 52 and oligo.tm('AGATACGCCAATGCACCAGC') == 55
    assert oligo.tm('ACGT') is None
    assert oligo.gc('GGCC') == 100.0 and oligo.gc('AATT') == 0.0


def test_a_lab_keeps_its_stocks_and_other_labs_do_not_see_them(as_user):
    ana, ben, zoe, boss = as_user('ana'), as_user('ben'), as_user('zoe'), as_user('boss')
    g = _ok(ana.post('/api/glycerol', json={'plasmid_name': 'pX', 'clone': '1'}), 201)['record']
    pr = _ok(ana.post('/api/primers', json={'name': 'P1', 'sequence': 'ACGTACGTACGTACGTAC'}), 201)['record']
    assert _ok(ben.get(f"/api/glycerol/{g['code']}"))['record']['code'] == g['code']
    _ok(ben.put(f"/api/primers/{pr['code']}", json={'location': 'Box 3'}))
    for path in (f"/api/glycerol/{g['code']}", f"/api/primers/{pr['code']}"):
        assert zoe.get(path).status_code == 404
        assert zoe.put(path, json={'notes': 'x'}).status_code == 404
    assert _ok(zoe.get('/api/glycerol'))['glycerol'] == [] and _ok(zoe.get('/api/primers/sequences'))['primers'] == []
    assert _ok(zoe.get('/api/search?q=P1'))['results'] == []
    # Zoe's lab has its own code and numbering; the administrator, in no lab, sees neither.
    zg = _ok(zoe.post('/api/glycerol', json={'plasmid_name': 'pY'}), 201)['record']
    assert zg['code'] == 'OL-G-0001'
    assert _ok(boss.get('/api/glycerol'))['glycerol'] == []


def test_an_administrator_has_no_rights_beyond_their_own_labs(as_user, world):
    """The suite's administrator manages accounts; here they are anyone, with only their own labs' stocks."""
    import sqlite3
    place = 'c3cd09ba9f18'
    ana, zoe, boss = as_user('ana'), as_user('zoe'), as_user('boss')
    mine = _ok(ana.post('/api/chemicals', json={'name': 'Ethanol', 'place_id': place}), 201)['record']
    pr = _ok(ana.post('/api/primers', json={'name': 'P1', 'sequence': 'ACGTACGTACGTACGTAC'}), 201)['record']
    theirs = _ok(zoe.post('/api/chemicals', json={'name': 'Methanol', 'place_id': place}), 201)['record']

    def shut_out(who, rec):
        path = f"/api/chemicals/{rec['code']}"
        assert who.get(path).status_code == 404
        assert who.put(path, json={'room': 'x'}).status_code == 404
        assert who.delete(path).status_code == 404
        assert who.post('/api/orders', json={'record': rec['code']}).status_code == 404

    # In no lab: nothing of any lab, to list, find, open, change, delete, order or find at a place.
    for rec in (mine, theirs):
        shut_out(boss, rec)
    assert _ok(boss.get('/api/chemicals'))['chemicals'] == [] and _ok(boss.get('/api/search?q=anol'))['results'] == []
    assert _ok(boss.get('/api/primers/sequences'))['primers'] == []
    assert _ok(boss.get(f'/api/places/{place}'))['records'] == []
    assert boss.put('/api/lab', json={'code': 'BOSS', 'lab': 'Gardiner Lab'}).status_code == 400
    own = _ok(boss.post('/api/chemicals', json={'name': 'Own'}), 201)['record']
    assert own['lab'] == 'user:boss' and _codes(_ok(boss.get('/api/chemicals'))) == {own['code']}

    # A member of Gardiner Lab: its stocks, as any member there, and still nothing of Other Lab's.
    conn = sqlite3.connect(world['paths']['suite'])
    conn.execute("INSERT INTO members VALUES ('boss', 1, 'member')")
    conn.commit()
    conn.close()
    boss = as_user('boss')
    assert _ok(boss.get(f"/api/chemicals/{mine['code']}"))['record']['name'] == 'Ethanol'
    _ok(boss.put(f"/api/primers/{pr['code']}", json={'location': 'Box 9'}))
    assert _codes(_ok(boss.get('/api/chemicals'))) == {mine['code']}
    assert {r['code'] for r in _ok(boss.get(f'/api/places/{place}'))['records']} == {mine['code']}
    shut_out(boss, theirs)
    # A member, not the lead: the lab's code is not theirs to choose.
    assert _ok(boss.get('/api/lab'))['can_change'] is False
    assert boss.put('/api/lab', json={'code': 'BOSS'}).status_code == 403


def _codes(payload, key='chemicals'):
    return {r['code'] for r in payload[key]}


def test_lab_code_follows_the_seed_bank_and_can_be_chosen_before_the_first_stock(as_user):
    lead, zoe = as_user('lead'), as_user('zoe')
    assert _ok(lead.get('/api/lab'))['code'] == 'GARD', 'as the seed bank has it'
    assert _ok(zoe.get('/api/lab'))['code'] == 'OL'
    assert zoe.put('/api/lab', json={'code': 'OTH'}).status_code == 403, 'a member does not choose it'
    assert lead.put('/api/lab', json={'code': 'OL'}).status_code == 400, "another lab's code"
    _ok(as_user('ana').post('/api/primers', json={'name': 'P', 'sequence': 'ACGTACGTACGTACGTAC'}), 201)
    assert lead.put('/api/lab', json={'code': 'GDL'}).status_code == 400, 'fixed once the lab has stocks'


def test_files_mentions_and_search_for_links(as_user, world):
    ana = as_user('ana')
    g = _ok(ana.post('/api/glycerol', json={'plasmid_name': 'pGFP', 'clone': '2'}), 201)['record']
    att = _ok(ana.post(f"/api/glycerol/{g['code']}/attachments", content_type='multipart/form-data',
                       data={'file': [(io.BytesIO(PNG), 'colony.png')]}), 201)['attachments'][0]
    assert ana.get(f"/api/attachments/{att['id']}").headers['Content-Disposition'].startswith('inline')
    assert as_user('zoe').get(f"/api/attachments/{att['id']}").status_code == 404
    conn = sqlite3.connect(world['paths']['notebook'])
    conn.execute("INSERT INTO notes VALUES ('n1', 'Minipreps', 'page', 'ana', '2026-10-15', NULL)")
    conn.execute("INSERT INTO links VALUES ('n1', 'stock', ?)", (g['code'],))
    conn.commit()
    conn.close()
    assert [m['title'] for m in _ok(ana.get(f"/api/glycerol/{g['code']}"))['record']['mentions']] == ['Minipreps']
    assert _ok(as_user('ben').get(f"/api/glycerol/{g['code']}"))['record']['mentions'] == []
    found = _ok(ana.get(f"/api/search?q={g['code']}"))['results']
    assert found[0] == {'kind': 'glycerol', 'code': g['code'], 'label': f"{g['code']} pGFP clone 2"}
    assert ana.delete(f"/api/glycerol/{g['code']}").status_code == 200
    assert ana.get(f"/api/glycerol/{g['code']}").status_code == 404


def test_a_glycerol_stock_is_linked_to_its_plasmid_and_says_when_it_cannot_be_opened(as_user, world):
    import sqlite3
    ana, ben = as_user('ana'), as_user('ben')
    # A stock made with only the plasmid's name: not linked yet.
    made = ana.post('/api/glycerol', json={'plasmid_name': 'pOld from the freezer list', 'clone': '2'}).get_json()['record']
    assert made['plasmid'] == {'state': 'unlinked'}
    # Linked to the editor's plasmid, it takes the name the plasmid has there.
    assert ana.put(f"/api/glycerol/{made['code']}", json={'plasmid_id': 'p1'}).status_code == 200
    rec = ana.get(f"/api/glycerol/{made['code']}").get_json()['record']
    assert (rec['plasmid_id'], rec['plasmid_name']) == ('p1', 'pGreen-35S-GFP')
    assert rec['plasmid'] == {'state': 'open', 'id': 'p1', 'name': 'pGreen-35S-GFP'}
    assert any('plasmid_id' in c['what'] for c in rec['changes']), 'the change is logged'
    # Only to plasmids this person may open, and ones that exist; an empty link changes nothing.
    conn = sqlite3.connect(world['paths']['editor'])
    conn.execute("INSERT INTO users VALUES ('zoe', 'zoe')")
    conn.execute("INSERT INTO sequences (id, name, sequence, shared, owner_id) VALUES ('p3', 'pZoes', 'ACGT', 1, 'zoe')")
    conn.commit()
    assert ana.put(f"/api/glycerol/{made['code']}", json={'plasmid_id': 'p3'}).status_code == 400   # another lab's
    assert ana.put(f"/api/glycerol/{made['code']}", json={'plasmid_id': 'nothing-like-it'}).status_code == 400
    assert ana.put(f"/api/glycerol/{made['code']}", json={'plasmid_id': ''}).status_code == 200
    assert ana.get(f"/api/glycerol/{made['code']}").get_json()['record']['plasmid_id'] == 'p1'
    # A lab mate's plasmid, even one not public: always the lab's to link and open.
    assert ben.put(f"/api/glycerol/{made['code']}", json={'plasmid_id': 'p2'}).status_code == 200
    assert ben.get(f"/api/glycerol/{made['code']}").get_json()['record']['plasmid']['state'] == 'open'
    # Pointing at another lab's plasmid (linked when it was public, say): it says why it will not open.
    sconn = sqlite3.connect(world['paths']['stocks'])
    sconn.execute("UPDATE glycerol SET plasmid_id = 'p3' WHERE code = ?", (made['code'],))
    sconn.commit()
    assert ana.get(f"/api/glycerol/{made['code']}").get_json()['record']['plasmid'] == {'state': 'other_lab', 'owner': 'zoe'}
    sconn.execute("UPDATE glycerol SET plasmid_id = 'p2' WHERE code = ?", (made['code'],))
    sconn.commit()
    # Gone from the editor's library: said so, rather than a link that goes nowhere.
    conn.execute("DELETE FROM sequences WHERE id = 'p2'")
    conn.commit()
    assert ana.get(f"/api/glycerol/{made['code']}").get_json()['record']['plasmid'] == {'state': 'missing'}


def test_someone_in_two_labs_sees_both_and_chooses_where_new_stocks_go(as_user, world):
    import sqlite3
    conn = sqlite3.connect(world['paths']['suite'])
    conn.executescript("""
        CREATE TABLE lab_members (username TEXT, lab_id INTEGER, role TEXT, lab_admin INTEGER DEFAULT 0,
                                  joined_at TEXT, PRIMARY KEY (username, lab_id));
        INSERT INTO lab_members (username, lab_id, role, joined_at) SELECT username, lab_id, role, '1' FROM members;
        INSERT INTO lab_members (username, lab_id, role, joined_at) VALUES ('zoe', 1, 'lab_lead', '9');
    """)
    conn.commit()
    ana, zoe = as_user('ana'), as_user('zoe')
    gardiner = ana.post('/api/glycerol', json={'plasmid_id': 'p1', 'plasmid_name': 'pGreen-35S-GFP'}).get_json()['record']
    assert zoe.get(f"/api/glycerol/{gardiner['code']}").status_code == 200
    mine = zoe.post('/api/primers', json={'name': 'oZ1', 'sequence': 'ACGTACGTACGTACGTAC', 'lab': 'Gardiner Lab'})
    assert mine.status_code == 201 and mine.get_json()['record']['lab'] == 'Gardiner Lab'
    first = zoe.post('/api/primers', json={'name': 'oZ2', 'sequence': 'ACGTACGTACGTACGTAC'}).get_json()['record']
    assert first['lab'] == 'Other Lab'
    assert zoe.post('/api/primers', json={'name': 'x', 'sequence': 'ACGTACGTACGT', 'lab': 'Smith Lab'}).status_code == 400
    assert zoe.get('/api/lab').get_json()['labs'] == ['Other Lab', 'Gardiner Lab']
    assert zoe.put('/api/lab', json={'code': 'OTH', 'lab': 'Other Lab'}).status_code == 403
    # Shared plasmids are seen within the owner's labs: Zoe, now in Gardiner Lab, sees Ana's.
    assert 'p1' in {p['id'] for p in zoe.get('/api/plasmids').get_json()['plasmids']}
    assert 'p1' not in {p['id'] for p in as_user('loner').get('/api/plasmids').get_json()['plasmids']}


PDF = b'%PDF-1.4\n' + b'\x00' * 64


def test_a_primers_5_and_3_prime_modifications_go_on_its_order(as_user, world):
    ana = as_user('ana')
    assert '6-FAM' in _ok(ana.get('/api/me'))['mods']['5'] and 'BHQ-1' in _ok(ana.get('/api/me'))['mods']['3']
    p = _ok(ana.post('/api/primers', json={'name': 'probe', 'sequence': 'GTAAAACGACGGCCAGT', 'mod5': '6-FAM', 'mod3': 'BHQ-1',
                                           'modifications': 'internal dT-TAMRA'}), 201)['record']
    assert (p['mod5'], p['mod3'], p['length']) == ('6-FAM', 'BHQ-1', 17)          # not in the sequence or its length
    assert [r['code'] for r in _ok(ana.get('/api/primers?q=BHQ'))['primers']] == [p['code']]
    order = _ok(ana.post('/api/orders', json={'record': p['code']}), 201)['order']
    assert order['details'] == ('5′-[6-FAM]GTAAAACGACGGCCAGT[BHQ-1]-3′ (17 nt); 5′ 6-FAM, 3′ BHQ-1; '
                                'other modifications: internal dT-TAMRA')
    plain = _ok(ana.post('/api/primers', json={'name': 'plain', 'sequence': 'ACGTACGTACGT'}), 201)['record']
    assert _ok(ana.post('/api/orders', json={'record': plain['code']}), 201)['order']['details'] == '5′-ACGTACGTACGT-3′ (12 nt)'
    _ok(ana.put(f"/api/primers/{plain['code']}", json={'mod5': 'Phosphate'}))
    assert _ok(ana.get(f"/api/primers/{plain['code']}"))['record']['mod5'] == 'Phosphate'


def test_chemicals_with_their_cas_number_and_safety_data_sheet(as_user):
    ana, ben, zoe = as_user('ana'), as_user('ben'), as_user('zoe')
    made = _ok(ana.post('/api/chemicals', json={'name': 'Ethanol absolute', 'cas': ' 64-17-5 ', 'room': 'O.703',
                                                 'size': '2.5 L'}), 201)['record']
    assert made['code'] == 'GARD-C-0001' and made['cas'] == '64-17-5' and made['sds'] is None
    # CAS numbers are checked, check digit too; one may be left out.
    assert 'check digit' in ana.post('/api/chemicals', json={'name': 'Typo', 'cas': '64-17-6'}).get_json()['error']
    assert ana.post('/api/chemicals', json={'name': 'Odd', 'cas': '6417-5'}).status_code == 400
    assert ana.post('/api/chemicals', json={'cas': '7732-18-5'}).status_code == 400, 'it needs a name'
    _ok(ana.post('/api/chemicals', json={'name': 'agarose'}), 201)
    # Listed by name; found by CAS number or room; the lab's, not another lab's.
    assert [c['name'] for c in _ok(ben.get('/api/chemicals'))['chemicals']] == ['agarose', 'Ethanol absolute']
    assert [c['code'] for c in _ok(ben.get('/api/chemicals?q=64-17'))['chemicals']] == ['GARD-C-0001']
    assert _ok(zoe.get('/api/chemicals'))['chemicals'] == []
    assert zoe.get('/api/chemicals/GARD-C-0001').status_code == 404
    # Its safety data sheet: a PDF captioned SDS, shown apart from its other files and marked in the list.
    _ok(ana.post('/api/chemicals/GARD-C-0001/attachments', content_type='multipart/form-data',
                 data={'file': [(io.BytesIO(PNG), 'bottle.png')]}), 201)
    _ok(ben.post('/api/chemicals/GARD-C-0001/attachments', content_type='multipart/form-data',
                 data={'file': [(io.BytesIO(PDF), 'ethanol-sds.pdf')], 'caption': 'SDS'}), 201)
    rec = _ok(ana.get('/api/chemicals/GARD-C-0001'))['record']
    assert rec['sds']['filename'] == 'ethanol-sds.pdf' and rec['sds']['preview']
    assert {c['code']: c['has_sds'] for c in _ok(ana.get('/api/chemicals'))['chemicals']} == {'GARD-C-0001': 1, 'GARD-C-0002': 0}
    assert zoe.get(f"/api/attachments/{rec['sds']['id']}").status_code == 404
    # Edited, logged; a code like any other stock's.
    _ok(ana.put('/api/chemicals/GARD-C-0001', json={'room': 'O.705', 'status': 'out'}))
    assert ana.put('/api/chemicals/GARD-C-0001', json={'status': 'used up'}).status_code == 400, 'a chemical is out'
    assert 'out' in _ok(ana.get('/api/me'))['chemical_status']
    assert "room: 'O.703' → 'O.705'" in _ok(ana.get('/api/chemicals/GARD-C-0001'))['record']['changes'][0]['what']
    assert ana.put('/api/chemicals/GARD-C-0001', json={'cas': '1-2-3'}).status_code == 400
    from app import records
    assert records.kind_of('gard-c-0001') == 'chemical'
    # Offered to the notebook's links.
    assert _ok(ana.get('/api/search?q=Ethanol'))['results'] == [
        {'kind': 'chemical', 'code': 'GARD-C-0001', 'label': 'GARD-C-0001 Ethanol absolute (CAS 64-17-5)',
             'disposal': ''}]


def test_the_page_links_to_the_safety_registers(as_user):
    page = as_user('ana').get('/').get_data(as_text=True)
    assert 'uusofos.itis.software' in page and 'chemwatch' in page and 'data-view="chemicals"' in page and 'data-view="antibodies"' in page


def test_antibodies(as_user):
    ana, ben, zoe = as_user('ana'), as_user('ben'), as_user('zoe')
    made = _ok(ana.post('/api/antibodies', json={
        'short_code': 'aGFP-m', 'description': 'Anti-GFP, monoclonal (B-2)', 'type': 'Primary', 'producer': 'Santa Cruz',
        'host': 'mouse', 'product_number': 'sc-9996', 'notes': '1:1000 in 5% milk for westerns'}), 201)['record']
    assert made['code'] == 'GARD-A-0001' and made['type'] == 'primary'
    _ok(ana.post('/api/antibodies', json={'short_code': 'aMs-HRP', 'type': 'secondary', 'host': 'goat'}), 201)
    assert ana.post('/api/antibodies', json={'type': 'secondary'}).status_code == 400, 'it needs a short code or description'
    assert ana.post('/api/antibodies', json={'short_code': 'x', 'type': 'tertiary'}).status_code == 400
    assert 'other' in _ok(ana.get('/api/me'))['antibody_types']
    # The lab's, found by any of its fields; not another lab's.
    assert [a['short_code'] for a in _ok(ben.get('/api/antibodies'))['antibodies']] == ['aGFP-m', 'aMs-HRP']
    assert [a['code'] for a in _ok(ben.get('/api/antibodies?q=sc-9996'))['antibodies']] == ['GARD-A-0001']
    assert [a['code'] for a in _ok(ben.get('/api/antibodies?q=goat'))['antibodies']] == ['GARD-A-0002']
    assert _ok(zoe.get('/api/antibodies'))['antibodies'] == []
    assert zoe.get('/api/antibodies/GARD-A-0001').status_code == 404
    _ok(ben.put('/api/antibodies/GARD-A-0001', json={'notes': '1:2000', 'status': 'used up'}))
    rec = _ok(ana.get('/api/antibodies/GARD-A-0001'))['record']
    assert rec['notes'] == '1:2000' and "status: 'in stock' → 'used up'" in rec['changes'][0]['what']
    from app import records
    assert records.kind_of('gard-a-0002') == 'antibody'
    # Linked from the notebook.
    assert _ok(ana.get('/api/search?q=aMs'))['results'] == [
        {'kind': 'antibody', 'code': 'GARD-A-0002', 'label': 'GARD-A-0002 aMs-HRP (secondary, goat)'}]


def test_label_codes_open_the_public_address_set_on_the_dashboard(world, monkeypatch):
    from app import people
    monkeypatch.setenv('SUITE_PUBLIC_URL', 'https://old.example.org/')
    assert people.public_url() == 'https://old.example.org'
    conn = sqlite3.connect(world['paths']['suite'])
    conn.execute('CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT)')
    conn.execute("INSERT INTO settings VALUES ('hosting.public_url', 'https://lab.example.org')")
    conn.commit()
    conn.close()
    assert people.public_url() == 'https://lab.example.org'


def test_someone_who_left_is_not_offered_any_more(world):
    from app import people
    assert 'ben' in people.people()
    conn = sqlite3.connect(world['paths']['suite'])
    conn.execute('CREATE TABLE archived (username TEXT PRIMARY KEY, archived_at TEXT, archived_by TEXT)')
    conn.execute("INSERT INTO archived VALUES ('ben', '2026-10-23T10:00:00Z', 'lead')")
    conn.commit()
    conn.close()
    assert 'ben' not in people.people() and people.archived() == {'ben': '2026-10-23T10:00:00Z'}


def test_office_and_text_files_open_in_the_browser(as_user, monkeypatch):
    import http.server
    import threading
    calls = []

    class Converter(http.server.BaseHTTPRequestHandler):
        def do_POST(self):
            body = self.rfile.read(int(self.headers['Content-Length']))
            calls.append((self.path, b'filename="plan.docx"' in body))
            self.send_response(200)
            self.end_headers()
            self.wfile.write(b'%PDF-1.4 the plan')

        def log_message(self, *args):
            pass

    server = http.server.HTTPServer(('127.0.0.1', 0), Converter)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    ana = as_user('ana')
    g = _ok(ana.post('/api/glycerol', json={'plasmid_name': 'pGFP', 'clone': '2'}), 201)['record']
    docx = b'PK\x03\x04' + b'\x00' * 40
    word, fasta = _ok(ana.post(f"/api/glycerol/{g['code']}/attachments", content_type='multipart/form-data',
                               data={'file': [(io.BytesIO(docx), 'plan.docx'), (io.BytesIO(b'>p1\nACGT\n'), 'p1.fa')]}),
                      201)['attachments']
    # Without the suite's converter an office file only downloads.
    assert word['view'] is False and fasta['view'] is True
    assert ana.get(f"/api/attachments/{word['id']}?view").headers['Content-Disposition'].startswith('attachment')
    shown = ana.get(f"/api/attachments/{fasta['id']}?view")
    assert shown.mimetype == 'text/plain' and shown.headers['Content-Disposition'].startswith('inline')
    assert 'sandbox' in shown.headers['Content-Security-Policy']
    monkeypatch.setenv('CONVERTER_URL', f'http://127.0.0.1:{server.server_port}')
    assert _ok(ana.get(f"/api/glycerol/{g['code']}"))['record']['attachments'][0]['view'] is True
    for _ in range(2):
        pdf = ana.get(f"/api/attachments/{word['id']}?view")
        assert pdf.mimetype == 'application/pdf' and pdf.data == b'%PDF-1.4 the plan'
        assert pdf.headers['Content-Disposition'] == "inline; filename*=UTF-8''plan.docx.pdf"
    assert calls == [('/forms/libreoffice/convert', True)], 'converted once, then kept'
    # The original still downloads, and others' files stay hidden.
    assert ana.get(f"/api/attachments/{word['id']}?download").data == docx
    assert as_user('zoe').get(f"/api/attachments/{word['id']}?view").status_code == 404
    server.shutdown()
    # A converter that is down: a message, and the download still works.
    monkeypatch.setenv('CONVERTER_URL', 'http://127.0.0.1:9')
    other = _ok(ana.post(f"/api/glycerol/{g['code']}/attachments", content_type='multipart/form-data',
                         data={'file': [(io.BytesIO(docx + b'x'), 'other.xls')]}), 201)['attachments'][0]
    failed = ana.get(f"/api/attachments/{other['id']}?view")
    assert failed.status_code == 502 and b'Download it' in failed.data


def test_the_about_and_help_pages_are_there_without_signing_in(world):
    client = world['app'].test_client()
    for path, heading in (('/about', 'Lab Stocks'), ('/help', 'How to use Lab Stocks')):
        r = client.get(path)
        assert r.status_code == 200, path
        body = r.get_data(as_text=True)
        assert heading in body and 'Trellis Tools' in body
    # Each points at the other, so neither is a dead end.
    assert '/help' in client.get('/about').get_data(as_text=True)
    assert '/about' in client.get('/help').get_data(as_text=True)


def test_every_page_reaches_the_suite_and_its_other_tools():
    """
    The bar's "Trellis Tools" link must point at the suite, not back at this tool (it once did, which also
    stopped the tool switcher loading, since it looks for the suite beside that link).
    """
    from pathlib import Path
    for page in sorted(Path('app/templates').glob('*.html')):
        html = page.read_text()
        if 'class="tt-bar"' not in html:
            continue
        assert 'class="tt-home" href="{{ links.suite_home }}"' in html, f'{page.name}: home link is not the suite'
        assert 'trellis/modules.js' in html, f'{page.name}: the other tools are not linked'


def test_the_suite_is_offered_the_owner_labs_tab(world, as_user):
    """
    The suite's dashboard builds its tabs from each tool's manifest, framing "src" as given. So the
    path must carry the prefix Lab Stocks is served at, or the tab would frame the suite's own root.
    """
    manifest = _ok(as_user('lead').get('/suite-manifest.json'))
    tab = next(t for t in manifest['tabs'] if t['id'] == 'stocks-elab-owners')
    assert tab['section'] == 'admin' and 'lab_admin' in tab['roles'] and 'admin' not in tab['roles']
    assert tab['src'].endswith('/elab-owners?embed=1')
    page = as_user('lead').get('/elab-owners')
    assert page.status_code == 200
    assert b'class="tt-bar"' in page.data, 'on its own it carries the suite bar'
    framed = as_user('lead').get('/elab-owners?embed=1')
    assert b'class="tt-bar"' not in framed.data, 'in a dashboard tab the suite provides the bar'
    assert b'modules.js' not in framed.data, 'and the tool switcher'


def test_a_chemical_says_how_and_where_to_get_rid_of_it(as_user, world):
    ana, zoe = as_user('ana'), as_user('zoe')
    how = 'Halogenated organic waste: the yellow can in the fume hood of O.703. Never down the sink.'
    made = _ok(ana.post('/api/chemicals', json={'name': 'Chloroform', 'cas': '67-66-3', 'disposal': how}), 201)['record']
    assert made['disposal'] == how
    assert _ok(ana.get(f"/api/chemicals/{made['code']}"))['record']['disposal'] == how
    # Another bottle of the same substance, left empty, takes it; one with its own keeps that.
    second = _ok(ana.post('/api/chemicals', json={'name': 'Chloroform, 1 L', 'cas': '67-66-3'}), 201)['record']
    assert second['disposal'] == how
    own = _ok(ana.post('/api/chemicals', json={'name': 'Chloroform HPLC', 'cas': '67-66-3', 'disposal': 'Return to supplier'}), 201)
    assert own['record']['disposal'] == 'Return to supplier'
    # Not from another lab's bottle, nor without a CAS number.
    assert _ok(zoe.post('/api/chemicals', json={'name': 'Chloroform', 'cas': '67-66-3'}), 201)['record']['disposal'] == ''
    assert _ok(ana.post('/api/chemicals', json={'name': 'Mystery'}), 201)['record']['disposal'] == ''
    # Changed like any field; and sent along to the notebook's search.
    _ok(ana.put(f"/api/chemicals/{made['code']}", json={'disposal': 'Chlorinated waste can, O.703'}))
    found = {r['code']: r for r in _ok(ana.get('/api/search?q=Chloroform'))['results']}
    assert found[made['code']]['disposal'] == 'Chlorinated waste can, O.703'
    assert found[second['code']]['disposal'] == how


def test_a_database_from_before_gets_the_disposal_column(world):
    import sqlite3
    from app import db
    conn = sqlite3.connect(db.path())
    conn.execute('ALTER TABLE chemicals DROP COLUMN disposal')
    conn.commit()
    conn.close()
    db.initialize()
    conn = sqlite3.connect(db.path())
    assert 'disposal' in {r[1] for r in conn.execute('PRAGMA table_info(chemicals)')}


def test_a_lab_admin_keeps_the_labs_disposal_routes(as_user, world):
    from test_orders import _lab_admins
    _lab_admins(world, 'lead')
    ana, lead, zoe, olga, boss = (as_user(u) for u in ('ana', 'lead', 'zoe', 'olga', 'boss'))
    assert _ok(ana.get('/api/disposal')) == {'lab': 'Gardiner Lab', 'routes': [], 'can_set': False}
    # Only the lab's lab admin changes them (not an administrator as such).
    assert ana.put('/api/disposal', json={'routes': ['Sink']}).status_code == 403
    assert olga.put('/api/disposal', json={'lab': 'Gardiner Lab', 'routes': ['Sink']}).status_code == 400   # not her lab
    kept = _ok(lead.put('/api/disposal', json={'routes': [
        '  Halogenated organic   waste: yellow can, O.703 ', '', 'Non-halogenated solvents: white can',
        'halogenated organic waste: yellow can, O.703']}))
    assert kept['routes'] == ['Halogenated organic waste: yellow can, O.703', 'Non-halogenated solvents: white can']
    assert kept['can_set'] is True
    # The lab sees them on a chemical's form, in that order; another lab does not.
    assert _ok(ana.get('/api/disposal'))['routes'] == kept['routes']
    assert _ok(zoe.get('/api/disposal'))['routes'] == []
    assert zoe.get('/api/disposal?lab=Gardiner Lab').status_code == 400
    assert boss.get('/api/disposal?lab=Gardiner Lab').status_code == 400               # not his lab
    assert boss.put('/api/disposal', json={'lab': 'Gardiner Lab', 'routes': ['Sink']}).status_code == 400
    # A chemical keeps the words chosen, whatever happens to the list later.
    made = _ok(ana.post('/api/chemicals', json={'name': 'DCM', 'disposal': kept['routes'][0]}), 201)['record']
    _ok(lead.put('/api/disposal', json={'routes': ['Something else']}))
    assert _ok(ana.get(f"/api/chemicals/{made['code']}"))['record']['disposal'] == kept['routes'][0]
    assert lead.put('/api/disposal', json={'routes': 'not a list'}).status_code == 400
    assert lead.put('/api/disposal', json={'routes': ['x' * 301]}).status_code == 400


def _stocks_js():
    from pathlib import Path
    return Path('app/static/js/stocks.js').read_text(encoding='utf-8')


def test_a_near_miss_in_the_tick_column_ticks_instead_of_opening_the_record():
    """Only the 13px box ticked; anywhere else in its cell opened the record."""
    js = _stocks_js()
    start = js.index("document.addEventListener('click', (e) => {")
    handler = js[start:js.index('}, true);', start)]
    assert "closest?.('td.pick')" in handler, 'clicks in a tick cell must be caught'
    assert 'e.stopPropagation()' in handler and 'box.click()' in handler
    assert '}, true);' in js[start:start + 1200], 'capture phase, before the row opens the record'
    assert "e.target.matches('input')" in handler, 'a click on the box itself is left alone'


def test_a_search_that_finds_nothing_does_not_say_there_are_no_stocks():
    """It said "Nothing here yet. New here?" for a search that simply matched nothing."""
    js = _stocks_js()
    start = js.index('listTable(kind, rows, q')
    body = js[start:start + 2200]
    assert 'if (!rows.length && q) {' in body, 'an empty search result must be told apart from an empty list'
    branch = body[body.index('if (!rows.length && q) {'):]
    branch = branch[:branch.index('if (!rows.length) {')]
    assert '“${q}”' in branch and 'Clear the search' in branch
    assert "'Nothing here yet.'" not in branch
    assert "'plant material matches'" in branch, 'plant material is not a plural'


def test_the_labels_button_says_what_turns_it_on():
    assert "'Tick rows in the first column to print labels for them'" in _stocks_js()


def test_each_rows_tick_box_names_its_row():
    assert "'aria-label': `Choose ${code} for labels`" in _stocks_js()


def test_the_order_buttons_say_they_are_actions():
    """Beside the order's own state, "✓ Ordered" with no tooltip could be read as the state."""
    js = _stocks_js()
    actions = js[js.index('  orderActions(o) {'):]
    actions = actions[:actions.index('\n  },\n')]
    assert "title: 'Mark it ordered, once you have placed the order'" in actions
    assert "title: 'Mark it received, once it has arrived'" in actions



def test_an_empty_list_says_when_the_other_labs_stocks_are_only_hidden():
    """
    With the chair group's other labs not shown, a list can be empty only for want of asking: it said
    "Nothing here yet" (or "No ... match") without a word about the stocks it was leaving out.
    """
    js = _stocks_js()
    start = js.index('listTable(kind, rows, q')
    body = js[start:start + 2200]
    assert 'hidden = null' in body and 'hidden.count > 0' in body
    assert "'Show them'" in body
    # In both empty states: after a search, and in place of the guide for a lab starting out.
    assert '“${q}”.`), hiddenHint,' in body
    assert 'hiddenHint || el(' in body
    # And the list is told how many it left out.
    assert 'count: all.length - shown.length' in js


def test_a_place_is_found_however_its_minus_and_degree_sign_are_typed(as_user):
    """
    "−80 °C freezer 1" is written with a minus sign and a degree sign a keyboard does not readily give.
    Typed as "-80 °C freezer 1" -- with an ordinary hyphen -- it found nothing, here or on the Lab Map's
    "Stocks kept here", which asks this search by the place's name. Nor did "-80 C" or "-80C".
    """
    ana = as_user('ana')
    kept = _ok(ana.post('/api/glycerol', json={'plasmid_name': 'pCold', 'location': '\u221280 \u00b0C freezer 1 / box 3'}), 201)['record']
    hyphened = _ok(ana.post('/api/glycerol', json={'plasmid_name': 'pWarm', 'location': '-20 freezer, 4 °C side'}), 201)['record']

    def codes(q):
        return [r['code'] for r in _ok(ana.get('/api/search', query_string={'q': q}))['results']]

    for typed in ('\u221280 \u00b0C freezer 1', '-80 \u00b0C freezer 1', '-80 C freezer 1', '-80C freezer 1', '-80 c FREEZER 1'):
        assert kept['code'] in codes(typed), typed
    # And the other way round: written with a hyphen, found with a minus sign; with no degree sign written, found with one.
    assert hyphened['code'] in codes('\u221220 freezer')
    assert hyphened['code'] in codes('4C side')
    # Still a search, not a match-everything: another freezer is not this one.
    assert kept['code'] not in codes('-20 freezer')
    # Listing one kind is the same search.
    listed = _ok(ana.get('/api/glycerol', query_string={'q': '-80C freezer'}))['glycerol']
    assert [r['code'] for r in listed] == [kept['code']]


def test_a_primers_sequence_is_still_searched_as_dna():
    """Folding is for words; a primer's sequence is DNA letters and is matched as written."""
    from pathlib import Path
    src = Path('app/records.py').read_text(encoding='utf-8')
    assert ' OR sequence LIKE ?' in src and 'norm(sequence)' not in src


def _two_page_pdf():
    """A portrait page, cropped, and a page turned a quarter: the editor sees each as it is shown."""
    from pypdf import PdfWriter
    w = PdfWriter()
    w.add_blank_page(width=300, height=400).cropbox.lower_left = (20, 30)
    w.add_blank_page(width=300, height=400).rotate(90)
    out = io.BytesIO()
    w.write(out)
    return out.getvalue()


def _shown(pdf_bytes, index):
    import pypdfium2 as pdfium
    return pdfium.PdfDocument(pdf_bytes)[index].render(scale=1).to_pil().convert('RGB')


def test_a_pdf_marked_up_gets_its_marks_drawn_into_a_copy_beside_it(as_user):
    import json
    ana, zoe = as_user('ana'), as_user('zoe')
    g = _ok(ana.post('/api/glycerol', json={'plasmid_name': 'pGFP', 'clone': '2'}), 201)['record']
    original = _two_page_pdf()
    pdf = _ok(ana.post(f"/api/glycerol/{g['code']}/attachments", content_type='multipart/form-data',
                       data={'file': [(io.BytesIO(original), 'sheet.pdf')]}), 201)['attachments'][0]

    # The editor gets each page's size as shown (cropped; turned), and each page as a picture.
    opened = _ok(ana.get(f"/api/attachments/{pdf['id']}/markup"))
    assert opened == {'id': pdf['id'], 'source_id': pdf['id'], 'mime': 'application/pdf', 'marks': [],
                      'pages': [{'w': 280, 'h': 370}, {'w': 400, 'h': 300}]}
    picture = ana.get(f"/api/attachments/{pdf['id']}/pages/1")
    assert picture.status_code == 200 and picture.mimetype == 'image/png'
    assert ana.get(f"/api/attachments/{pdf['id']}/pages/2").status_code == 400

    box = {'t': 'rect', 'c': '#ff0000', 'w': 4, 'p': [10, 10, 100, 60], 'pg': 1}
    words = {'t': 'text', 'c': '#0000ff', 'w': 12, 'p': [40, 200], 's': 'lot 3: 5 µl', 'pg': 0}
    marked = _ok(ana.post(f"/api/attachments/{pdf['id']}/markup", data={'marks': json.dumps([box, words])}), 201)['attachment']
    assert (marked['filename'], marked['source_id'], marked['mime']) == ('sheet (marked up).pdf', pdf['id'], 'application/pdf')
    data = ana.get(f"/api/attachments/{marked['id']}").data
    shown = _shown(data, 1)
    assert shown.getpixel((10, 35)) == (255, 0, 0) and shown.getpixel((55, 35)) == (255, 255, 255)
    assert ana.get(f"/api/attachments/{pdf['id']}").data == original
    from pypdf import PdfReader
    assert 'lot 3: 5 µl' in PdfReader(io.BytesIO(data)).pages[0].extract_text()

    # Opened again: the original's pages with the marks to change; marked again, it replaces the first.
    again = _ok(ana.get(f"/api/attachments/{marked['id']}/markup"))
    assert again['source_id'] == pdf['id'] and [m['pg'] for m in again['marks']] == [1, 0]
    second = _ok(ana.post(f"/api/attachments/{marked['id']}/markup", data={'marks': json.dumps([box])}), 201)['attachment']
    listed = [a['id'] for a in _ok(ana.get(f"/api/glycerol/{g['code']}"))['record']['attachments']]
    assert listed == [pdf['id'], second['id']]

    # Only PDFs, only pages it has; another lab cannot see or mark it.
    assert ana.post(f"/api/attachments/{pdf['id']}/markup", data={'marks': json.dumps([{**box, 'pg': 2}])}).status_code == 400
    assert zoe.get(f"/api/attachments/{pdf['id']}/markup").status_code == 404
    assert zoe.get(f"/api/attachments/{pdf['id']}/pages/0").status_code == 404
    assert zoe.post(f"/api/attachments/{pdf['id']}/markup", data={'marks': json.dumps([box])}).status_code in (403, 404)


def test_libreoffice_and_rtf_files_open_in_the_browser_too(as_user, monkeypatch):
    import sqlite3
    from app import db
    monkeypatch.setenv('CONVERTER_URL', 'http://127.0.0.1:9')
    ana = as_user('ana')
    g = _ok(ana.post('/api/glycerol', json={'plasmid_name': 'pGFP', 'clone': '2'}), 201)['record']
    odf = b'PK\x03\x04' + b'\x00' * 40
    files = _ok(ana.post(f"/api/glycerol/{g['code']}/attachments", content_type='multipart/form-data',
                         data={'file': [(io.BytesIO(odf + n.encode()), n) for n in
                                        ('minutes.odt', 'plates.ods', 'talk.odp', 'letter.rtf')]}), 201)['attachments']
    assert [(f['kind'], f['view']) for f in files] == [('word', True), ('excel', True), ('powerpoint', True), ('word', True)]
    # One attached before its ending was known, kept as plain bytes, is known by its name and sent to the converter.
    with sqlite3.connect(db.path()) as conn:
        conn.execute("UPDATE attachments SET mime = 'application/octet-stream' WHERE id = ?", (files[0]['id'],))
    old = next(a for a in _ok(ana.get(f"/api/glycerol/{g['code']}"))['record']['attachments'] if a['id'] == files[0]['id'])
    assert (old['kind'], old['view']) == ('word', True)
    assert ana.get(f"/api/attachments/{files[0]['id']}?view").status_code == 502
