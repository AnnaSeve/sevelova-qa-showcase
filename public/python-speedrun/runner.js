const runtimeUrl = 'https://cdn.jsdelivr.net/pyodide/v0.26.4/full/';
const send = self.postMessage.bind(self);
let python;
let pytestReady = false;
let subjects;
let mutants;

function callPython(name, args) {
  const fn = python.globals.get(name);
  try {
    return fn(...args);
  } finally {
    fn.destroy();
  }
}

self.addEventListener('message', async ({ data: { id, action, args } }) => {
  try {
    let result;
    switch (action) {
      case 'start': {
        importScripts(runtimeUrl + 'pyodide.js');
        python = await loadPyodide({ indexURL: runtimeUrl });
        const [engine, lessonSubjects, lessonMutants] = args;
        subjects = lessonSubjects;
        mutants = lessonMutants;
        python.runPython(engine);
        break;
      }
      case 'runPythonTask':
        result = JSON.parse(callPython('run_task', args));
        break;
      case 'preparePytest':
        if (!pytestReady) {
          importScripts('pytest-wheels.js');
          for (const encoded of Object.values(self.PY_WHEELS_B64)) {
            const wheel = Uint8Array.from(atob(encoded), (char) => char.charCodeAt(0));
            python.unpackArchive(wheel, 'zip', { extractDir: '/lib/python3.12/site-packages' });
          }
          callPython('setup_playground', [subjects, mutants]);
          pytestReady = true;
        }
        break;
      case 'runPytest':
        result = JSON.parse(callPython('run_pytest', args));
        break;
      case 'listMutants':
        result = JSON.parse(callPython('mutant_list', args));
        break;
      default:
        throw new Error('Unknown playground action.');
    }
    send({ id, result });
  } catch (error) {
    send({ id, error: error instanceof Error ? error.message : String(error) });
  }
});
