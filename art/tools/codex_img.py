"""Makes one image with the Codex CLI, for art/. Prints one line and exits 0 when <out>/generated.png is there.

    python3 art/tools/codex_img.py --prompt p.txt --out new-folder [--ref a.png --ref b.png]

Same recipe as the generate2dmedia skill (read-only sandbox, no shell, no network tools). Used instead of its
route_media.py because Codex 0.180.0 reports the image tool as `tool_call`, which that script takes for a forbidden
tool. This one reads the tool's name and still stops at anything but the image tool and the `exec` it is called through.
"""
import argparse, json, re, shutil, subprocess, sys, tempfile
from pathlib import Path

SKILL = Path(__file__).resolve().parents[2] / '.claude/skills/generate2dmedia/scripts'
sys.path.insert(0, str(SKILL))
import cli_media, forge_doctor  # noqa: E402

ALLOWED_TOOL = re.compile(r'(?i)image.?gen|^(functions[._]?)?exec$|^functions$')

cli = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
cli.add_argument('--prompt', type=Path, required=True)
cli.add_argument('--out', type=Path, required=True, help='a folder that does not exist yet')
cli.add_argument('--ref', type=Path, action='append', default=[], help='reference image, in the order of the prompt')
args = cli.parse_args()

codex = shutil.which('codex') or sys.exit('error: codex is not on PATH')
prompt = args.prompt.read_text(encoding='utf-8')
args.out.mkdir(parents=True)
thread = None
with tempfile.TemporaryDirectory(prefix='codex-img-') as folder:
    run = Path(folder)
    images = [Path(shutil.copy(ref, run / f'reference-{i}{ref.suffix}')) for i, ref in enumerate(args.ref, 1)]
    with open(args.out / 'events.jsonl', 'w') as log, subprocess.Popen(
        cli_media.codex_argv([codex], run, images), cwd=run, env=forge_doctor.isolated_env('codex'),
        stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, text=True,
    ) as child:
        child.stdin.write(cli_media.codex_input(prompt, len(images)))
        child.stdin.close()
        for line in child.stdout:
            log.write(line)
            try:
                event = json.loads(line)
            except ValueError:
                continue
            thread = event.get('thread_id', thread)
            item = event.get('item') or {}
            kind = item.get('type', '')
            if not kind or kind in cli_media.CODEX_ALLOWED_ITEMS or cli_media.CODEX_IMAGE_ITEM.search(kind):
                continue
            tool = str(item.get('tool') or item.get('name') or '')
            if kind != 'tool_call' or not ALLOWED_TOOL.search(tool):
                child.kill()
                sys.exit(f'error: codex tried another tool ({kind} {tool}); stopped')
    if child.returncode != 0:
        sys.exit(f'error: codex ended with {child.returncode}, see {args.out}/events.jsonl')

made = sorted((Path.home() / '.codex/generated_images' / str(thread)).glob('*.png'))
if len(made) != 1:
    sys.exit(f'error: expected one image, found {len(made)}')
shutil.copy(made[0], args.out / 'generated.png')
print(args.out / 'generated.png')
