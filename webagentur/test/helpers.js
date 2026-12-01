'use strict';
const os = require('node:os'); const fs = require('node:fs'); const path = require('node:path');
const { openDb } = require('../src/db');
function tmpDb(name = 'db') { const f = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'agt-')), name + '.db'); return openDb(f); }
const rec = (o = {}) => ({ name: 'Beispiel Bäckerei Muster', street: 'Hauptstrasse 5', zip: '6403', place: 'Küssnacht am Rigi', phone: '041 000 11 22', email: 'info@muster-demo.invalid', website: '', industry: 'baeckerei', ...o });
let n = 0; const src = (o = {}) => ({ source: 't', source_id: 'id' + (++n), ...o });
module.exports = { tmpDb, rec, src };
