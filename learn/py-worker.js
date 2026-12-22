// Runs Python (Pyodide) off the main screen so a stuck loop can't freeze the app.
import { loadPyodide } from './py/pyodide.mjs';

let py = null;
const ready = (async () => {
  py = await loadPyodide({ indexURL: new URL('./py/', self.location.href).href });
  postMessage({ type: 'ready' });
})().catch(err => postMessage({ type: 'fatal', error: String(err) }));

const HARNESS = `
import sys, io, json, traceback
_out = io.StringIO()
_old = sys.stdout
sys.stdout = _out
_results = []
_error = None
def _norm(x):
    if isinstance(x, (list, tuple)):
        return [_norm(v) for v in x]
    if isinstance(x, dict):
        return {k: _norm(v) for k, v in x.items()}
    return x
def _same(a, b):
    a, b = _norm(a), _norm(b)
    if isinstance(a, bool) or isinstance(b, bool):
        return a == b
    if isinstance(a, (int, float)) and isinstance(b, (int, float)):
        return abs(a - b) < 1e-6
    if isinstance(a, list) and isinstance(b, list):
        return len(a) == len(b) and all(_same(x, y) for x, y in zip(a, b))
    if isinstance(a, dict) and isinstance(b, dict):
        return a.keys() == b.keys() and all(_same(a[k], b[k]) for k in a)
    return a == b
_ns = {}
try:
    exec(USER_CODE, _ns)
    for _call, _exp_json in json.loads(TESTS_JSON):
        _exp = json.loads(_exp_json)
        try:
            _got = eval(_call, _ns)
            _results.append([_call, repr(_exp), repr(_got), _same(_got, _exp)])
        except Exception as _e:
            _results.append([_call, repr(_exp), type(_e).__name__ + ': ' + str(_e), False])
except Exception:
    _error = traceback.format_exc(limit=2).replace('File "<string>", ', '')
finally:
    sys.stdout = _old
json.dumps({"results": _results, "error": _error, "output": _out.getvalue()})
`;

onmessage = async e => {
  const { id, code, tests } = e.data;
  try {
    await ready;
    if (!py) throw new Error('Python did not load');
    py.globals.set('USER_CODE', code);
    py.globals.set('TESTS_JSON', JSON.stringify((tests || []).map(([c, exp]) => [c, JSON.stringify(exp)])));
    const out = py.runPython(HARNESS);
    postMessage({ type: 'result', id, ...JSON.parse(out) });
  } catch (err) {
    postMessage({ type: 'result', id, results: [], error: String(err), output: '' });
  }
};
