"""Private, read-only report rendered by the loopback preview only."""
from collections import Counter
from datetime import datetime, timedelta, timezone
from html import escape
from pathlib import Path

from analytics import report


def dashboard(db_path, days=7):
    today = datetime.now(timezone.utc).date()
    start = today - timedelta(days=days - 1)
    rows = report(db_path, start.isoformat(), today.isoformat())
    totals, daily = Counter(), Counter()
    groups = {}
    for row in rows:
        event, key, count = row['event'], row['value'], row['count']
        totals[event] += count
        if event == 'pageview':
            daily[row['day']] += count
        groups.setdefault(event, Counter())[key] += count

    def number(event, label):
        return f'<div><small>{label}</small><strong>{totals[event]:,}</strong></div>'

    def breakdown(event, title, values=None):
        counts = groups.get(event, Counter())
        peak = max(counts.values(), default=1)
        lines = []
        for key in values or sorted(counts, key=counts.get, reverse=True):
            count = counts[key]
            label = {'stack': 'Pico 2 W', 'bloom': 'Rotor', 'flux': 'SafeSpool', 'utwind': 'UT Wind',
                     'ut-wind': 'UT Wind', 'utwind-study': 'UT Wind', 'can': 'CAN bus', 'quality':'Power quality',
                     'utek':'UTEK', 'entry-pico':'Pico 2 W', 'pico':'Pico 2 W',
                     'safespool':'SafeSpool'}.get(key, key.removeprefix('work-').removeprefix('entry-').replace('-', ' ').title())
            if event == 'scroll_milestone':
                label += '%'
            lines.append(f'<div class="line"><span>{escape(label)}</span>'
                         f'<meter min="0" max="{peak}" value="{count}"></meter><b>{count:,}</b></div>')
        lines = ''.join(lines) or '<p>No activity in this period.</p>'
        return f'<section><h2>{title}</h2>{lines}</section>'

    dates = [start + timedelta(days=i) for i in range(days)]
    peak = max(daily.values(), default=1)
    chart = ''
    for date in dates:
        n = daily[date.isoformat()]
        label = f'{date.isoformat()} · {n} views'
        chart += (f'<div title="{label}" aria-label="{label}">'
                  f'<i style="height:{100*n/peak:.3f}%"></i></div>')
    metrics = ''.join(number(*pair) for pair in [
        ('pageview','Page views'), ('bench_visit','Bench visits'),
        ('resume_download','Résumé clicks'), ('contact_click','Contact clicks')])
    sections = ''.join(breakdown(*args) for args in [
        ('pageview', 'Pages', ['home','workbench','projects','research','pico','ut-wind','about','contact','other']),
        ('scroll_milestone','Cover progress',['25','50','75','100']),
        ('cover_scene','Cover scenes',['stack','flux','bloom']),
        ('bench_visit','3D exhibits'), ('project_dialog_open','Case studies'), ('entry_open','Project notes')])
    template = Path(__file__).with_name('dashboard.html').read_text(encoding='utf-8')
    return template.replace('METRICS', metrics).replace('CHART', chart).replace(
        'SECTIONS', sections).replace('START', start.isoformat()).replace('TODAY', today.isoformat()).replace(
        'PERIOD', str(days)).encode('utf-8')
