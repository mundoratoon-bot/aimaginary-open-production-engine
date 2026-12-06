import argparse
import csv
import json
import shutil
import subprocess
import sys
from pathlib import Path

ROLES = ('planning', 'implementation', 'review')

def load(path):
    data = json.loads(Path(path).read_text(encoding='utf-8'))
    if not isinstance(data, dict):
        raise ValueError('Manifest must be an object')
    return data

def validate(data):
    errors = []
    if not isinstance(data.get('title'), str) or not data['title'].strip():
        errors.append('title must be nonempty text')
    fps = data.get('fps')
    if type(fps) is not int or fps not in (24, 25, 30, 50, 60):
        errors.append('fps must be one of 24, 25, 30, 50, 60')
    locks = data.get('locks', {})
    if not isinstance(locks, dict) or any(not isinstance(k,str) or not isinstance(v,str) or not v.strip() for k,v in locks.items()):
        errors.append('locks must map names to nonempty text')
        locks = {}
    shots = data.get('shots')
    if not isinstance(shots, list) or not shots:
        return errors + ['shots must be a nonempty list']
    seen = set()
    for i, shot in enumerate(shots, 1):
        prefix = f'shot {i}'
        if not isinstance(shot, dict):
            errors.append(f'{prefix}: must be an object'); continue
        sid = shot.get('id')
        if not isinstance(sid,str) or not sid.strip() or sid in seen:
            errors.append(f'{prefix}: missing or duplicate id')
        else:
            seen.add(sid)
        if type(shot.get('frames')) is not int or shot['frames'] <= 0:
            errors.append(f'{prefix}: frames must be a positive integer')
        for field in ('action','camera'):
            if not isinstance(shot.get(field),str) or not shot[field].strip():
                errors.append(f'{prefix}: {field} must be nonempty text')
        refs = shot.get('locks', [])
        if not isinstance(refs,list) or any(not isinstance(ref,str) or ref not in locks for ref in refs):
            errors.append(f'{prefix}: unknown or invalid lock references')
    return errors

def timeline(data):
    cursor = 0
    for s in data['shots']:
        end = cursor + s['frames']
        yield {'id': s['id'], 'start_frame': cursor, 'end_frame_exclusive': end, 'duration_seconds': round(s['frames']/data['fps'], 6), 'action': s['action'], 'camera': s['camera']}
        cursor = end

def prompts(data):
    return [{'id': s['id'], 'prompt': '\n'.join([f"Action: {s['action']}", f"Camera: {s['camera']}", f"Duration: {s['frames']/data['fps']:.3f} seconds", *[f"Continuity — {k}: {data['locks'][k]}" for k in s.get('locks', [])], 'Avoid unintended identity, wardrobe or prop changes.'])} for s in data['shots']]

def handoff(data):
    return {'mode': 'manual handoff; no agents executed', 'title': data['title'], 'tasks': [
        {'role': 'planning', 'suggested_tool': 'Claude Code', 'task': 'Review manifest and propose shot plan. Do not modify media.'},
        {'role': 'implementation', 'suggested_tool': 'Codex', 'task': 'Implement approved changes and run tests.'},
        {'role': 'review', 'suggested_tool': 'OpenCode', 'task': 'Review implementation, continuity and QC findings.'}], 'shots': list(timeline(data))}

def media_qc(path, width, height, require_audio=True):
    if not shutil.which('ffprobe'):
        raise ValueError('ffprobe is required for media QC; install FFmpeg')
    p = subprocess.run(['ffprobe','-v','error','-show_streams','-show_format','-of','json',str(Path(path).resolve())], capture_output=True, text=True, timeout=30, check=True)
    info = json.loads(p.stdout)
    streams = info.get('streams', [])
    video = next((s for s in streams if s.get('codec_type') == 'video' and not s.get('disposition',{}).get('attached_pic')), {})
    audio = any(s.get('codec_type') == 'audio' for s in streams)
    checks = {'video_present': bool(video), 'dimensions_match': (video.get('width'),video.get('height')) == (width,height), 'audio_present_or_optional': audio or not require_audio}
    return {'passed': all(checks.values()), 'checks': checks, 'actual_dimensions': [video.get('width'),video.get('height')], 'audio_present': audio, 'duration_seconds': info.get('format',{}).get('duration'), 'limitations': 'Metadata only; does not verify sync, perceptual quality or continuity.'}

def main(argv=None):
    p = argparse.ArgumentParser(description='Local-first audiovisual workflow tools')
    sub = p.add_subparsers(dest='command', required=True)
    for name in ('validate','prompts','timeline','handoff'):
        q=sub.add_parser(name); q.add_argument('manifest')
        if name=='timeline': q.add_argument('--csv', type=Path)
    q=sub.add_parser('qc'); q.add_argument('media'); q.add_argument('--width',type=int,default=1920); q.add_argument('--height',type=int,default=1080); q.add_argument('--no-audio',action='store_true')
    args=p.parse_args(argv)
    try:
        if args.command=='qc':
            if min(args.width,args.height)<=0: raise ValueError('Dimensions must be positive')
            result=media_qc(args.media,args.width,args.height,not args.no_audio)
            print(json.dumps(result,indent=2)); return 0 if result['passed'] else 1
        d=load(args.manifest); errors=validate(d)
        if errors:
            print(json.dumps({'valid':False,'errors':errors},indent=2),file=sys.stderr); return 1
        if args.command=='validate': result={'valid':True,'shots':len(d['shots'])}
        elif args.command=='prompts': result=prompts(d)
        elif args.command=='handoff': result=handoff(d)
        else:
            result=list(timeline(d))
            if args.csv:
                with args.csv.open('x',encoding='utf-8',newline='') as f:
                    w=csv.DictWriter(f,fieldnames=list(result[0])); w.writeheader(); w.writerows(result)
        print(json.dumps(result,indent=2,ensure_ascii=False)); return 0
    except (OSError,ValueError,subprocess.SubprocessError) as e:
        print(f'Error: {e}',file=sys.stderr); return 2

if __name__=='__main__':
    raise SystemExit(main())
