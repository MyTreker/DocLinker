import { invoke } from '@tauri-apps/api/core';
import type { JupyterCell, JupyterCellOutput } from '../types';
import { normalizeCellSource } from './jupyterUtils';
import { isTauriRuntime } from './craftViewers';

interface IdeCommandResult {
  exitCode: number;
  stdout: string;
  stderr: string;
  durationMs: number;
}

export interface ExecutionResponse {
  outputs: JupyterCellOutput[];
  durationMs: number;
}

const PERSISTENT_KERNEL_DRIVER = `
import ast, base64, contextlib, io, json, sys, traceback

ns = {'__name__': '__main__'}
images = []
_mpl_plt = None

def _hook_mpl():
    global _mpl_plt
    if _mpl_plt is not None:
        return
    try:
        import matplotlib
        matplotlib.use('Agg')
        import matplotlib.pyplot as plt
        def _custom_show(*args, **kwargs):
            for num in plt.get_fignums():
                fig = plt.figure(num)
                buf = io.BytesIO()
                fig.savefig(buf, format='png', bbox_inches='tight', dpi=130)
                buf.seek(0)
                images.append(base64.b64encode(buf.read()).decode('ascii'))
            plt.close('all')
        plt.show = _custom_show
        _mpl_plt = plt
    except Exception:
        pass

_hook_mpl()

def _run_code(src):
    out_buf = io.StringIO()
    err_buf = io.StringIO()
    result_obj = None
    has_result = False
    err_info = None
    try:
        tree = ast.parse(src, mode='exec')
        last_expr = None
        if tree.body and isinstance(tree.body[-1], ast.Expr):
            last_expr = ast.Expression(tree.body.pop().value)
            ast.fix_missing_locations(last_expr)
        ast.fix_missing_locations(tree)
        with contextlib.redirect_stdout(out_buf), contextlib.redirect_stderr(err_buf):
            if tree.body:
                exec(compile(tree, '<cell>', 'exec'), ns)
            if last_expr is not None:
                result_obj = eval(compile(last_expr, '<cell>', 'eval'), ns)
                if result_obj is not None:
                    has_result = True
    except Exception as ex:
        err_info = {
            'ename': type(ex).__name__,
            'evalue': str(ex),
            'traceback': traceback.format_exc().splitlines()
        }
    return out_buf.getvalue(), err_buf.getvalue(), has_result, result_obj, err_info

_real_stdout = sys.stdout
for raw_line in sys.stdin:
    raw_line = raw_line.strip()
    if not raw_line:
        continue
    req = json.loads(raw_line)
    code = req.get('code', '')
    exec_num = int(req.get('execNum', 1))
    images.clear()

    stdout_s, stderr_s, has_res, res_obj, err_info = _run_code(code)
    if _mpl_plt is not None and _mpl_plt.get_fignums():
        try:
            _mpl_plt.show()
        except Exception:
            pass

    outputs = []
    if stdout_s:
        outputs.append({'output_type': 'stream', 'name': 'stdout', 'text': stdout_s.splitlines(True)})
    if stderr_s:
        outputs.append({'output_type': 'stream', 'name': 'stderr', 'text': stderr_s.splitlines(True)})
    for b64_img in images:
        outputs.append({
            'output_type': 'display_data',
            'data': {'image/png': b64_img},
            'metadata': {}
        })
    if has_res:
        data = {'text/plain': repr(res_obj)}
        if hasattr(res_obj, '_repr_html_'):
            try:
                html_val = res_obj._repr_html_()
                if isinstance(html_val, str):
                    data['text/html'] = html_val
            except Exception:
                pass
        outputs.append({
            'output_type': 'execute_result',
            'execution_count': exec_num,
            'data': data,
            'metadata': {}
        })
    if err_info:
        outputs.append({
            'output_type': 'error',
            'ename': err_info['ename'],
            'evalue': err_info['evalue'],
            'traceback': err_info['traceback']
        })

    _real_stdout.write('__JNB_OUT__' + json.dumps(outputs) + '\\n')
    _real_stdout.flush()
`.trim();

export async function executeNotebookCell(
  cells: JupyterCell[],
  targetCellIndex: number,
  cwd?: string,
  kernelKey: string = 'default',
  execNum: number = 1
): Promise<ExecutionResponse> {
  if (!isTauriRuntime()) {
    return {
      durationMs: 0,
      outputs: [
        {
          output_type: 'error',
          ename: 'RuntimeUnavailable',
          evalue: 'Python cell execution requires the noDir desktop app (Tauri runtime).',
          traceback: ['RuntimeUnavailable: Python execution is available in the desktop app.']
        }
      ]
    };
  }

  const targetCell = cells[targetCellIndex];
  const code = targetCell ? normalizeCellSource(targetCell.source) : '';

  try {
    const res = await invoke<IdeCommandResult>('run_python_cell_fast', {
      kernelKey,
      code,
      execNum,
      driverCode: PERSISTENT_KERNEL_DRIVER,
      cwd: cwd || null
    });

    const marker = '__JNB_OUT__';
    const idx = res.stdout.indexOf(marker);
    if (idx >= 0) {
      const jsonStr = res.stdout.slice(idx + marker.length).trim();
      const parsed = JSON.parse(jsonStr) as JupyterCellOutput[];
      return { outputs: parsed, durationMs: res.durationMs };
    }

    const errText = (res.stderr || res.stdout || 'Python execution failed.').trim();
    return {
      durationMs: res.durationMs,
      outputs: [
        {
          output_type: 'error',
          ename: 'ExecutionError',
          evalue: errText.split('\n')[0] || 'Execution failed',
          traceback: errText.split('\n')
        }
      ]
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return {
      durationMs: 0,
      outputs: [
        {
          output_type: 'error',
          ename: 'KernelError',
          evalue: msg,
          traceback: [msg]
        }
      ]
    };
  }
}

export async function restartPythonKernel(kernelKey: string): Promise<void> {
  if (!isTauriRuntime()) return;
  try {
    await invoke('restart_python_kernel', { kernelKey });
  } catch {}
}
