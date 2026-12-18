import { DOC, DocLink, StatusPill } from '../../../stories/docs-kit/docs-kit';
import { AREAS, CHANGES, SOURCE, type Area, type Change, type Shot } from './changes';

/**
 * Before and after for every change built in Alt on Dec 17 and 18, grouped by area: the screen
 * before, the screen after, where the change came from, why, and the decisions taken. `area`
 * keeps one area; without it, every area with its heading.
 */
export function ChangeCards({ area }: { area?: Area }) {
  const areas = AREAS.filter((a) => !area || a.id === area);
  let n = 0;
  return (
    <div style={{ display: 'grid', gap: 36 }}>
      {areas.map((a) => (
        <div key={a.id} data-area={a.id} style={{ display: 'grid', gap: 20 }}>
          {!area && (
            <header>
              <h3 id={`area-${a.id}`} style={{ margin: 0, fontSize: 21, color: DOC.ink }}>{a.title}</h3>
              <p style={{ margin: '4px 0 0', fontSize: 14, color: DOC.muted }}>{a.intro}</p>
            </header>
          )}
          {CHANGES.filter((c) => c.area === a.id).map((c) => (
            <Card key={c.id} change={c} n={++n} />
          ))}
        </div>
      ))}
    </div>
  );
}

const STATUS = {
  built: <StatusPill tone="done">Built</StatusPill>,
  feedback: <StatusPill tone="open">For club feedback</StatusPill>,
  new: <StatusPill tone="now">New</StatusPill>,
};

const label = { fontSize: 12, fontWeight: 800, letterSpacing: '.06em', color: DOC.muted, textTransform: 'uppercase' } as const;

function Card({ change: c, n }: { change: Change; n: number }) {
  const src = SOURCE[c.source];
  return (
    <section id={c.id} data-change={c.id} style={{ border: `1px solid ${DOC.line}`, borderRadius: 16, padding: 20, background: '#fff' }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
        <span style={label}>Change {n}</span>
        <span data-source={c.source} style={{ fontSize: 11.5, fontWeight: 800, padding: '2px 9px', borderRadius: 999, background: src.bg, color: src.fg }}>
          {src.label}
        </span>
        {STATUS[c.status]}
      </div>
      <h4 style={{ margin: '6px 0 14px', fontSize: 19, lineHeight: '25px', color: DOC.ink }}>{c.title}</h4>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
        <Panel title="Before" shot={c.before} />
        <Panel title="After" shot={c.after} accent />
      </div>

      <div style={{ marginTop: 18, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20 }}>
        <div>
          <div style={label}>Where it came from</div>
          <p style={{ margin: '6px 0 0', fontSize: 14, lineHeight: '21px', color: DOC.body }}>{c.origin}</p>
          <div style={{ ...label, marginTop: 14 }}>Why</div>
          <ul style={{ margin: '6px 0 0', paddingLeft: 18, fontSize: 14, lineHeight: '21px', color: DOC.body }}>
            {c.why.map((w, i) => (
              <li key={i} style={{ marginBottom: 4 }}>
                {w}
              </li>
            ))}
          </ul>
        </div>
        <div>
          <div style={label}>Decisions</div>
          <ul style={{ listStyle: 'none', padding: 0, margin: '6px 0 0', display: 'grid', gap: 8 }}>
            {c.decisions.map((d, i) => (
              <li key={i} data-decision style={{ fontSize: 14, lineHeight: '21px', color: DOC.body, borderLeft: `3px solid ${DOC.line}`, paddingLeft: 10 }}>
                {d.what}
                <div style={{ fontSize: 12.5, color: DOC.muted, fontWeight: 600 }}>{d.by}</div>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}

function Panel({ title, shot, accent }: { title: string; shot: Shot; accent?: boolean }) {
  return (
    <figure style={{ margin: 0 }}>
      <div style={{ fontSize: 12, fontWeight: 800, color: accent ? DOC.brandText : DOC.muted, marginBottom: 6 }}>{title}</div>
      {shot.img ? (
        <a href={shot.img} target="_blank" rel="noreferrer" style={{ display: 'block', borderRadius: 10, overflow: 'hidden', border: `1px solid ${DOC.line}`, background: '#f6f7f6' }}>
          <img src={shot.img} alt={typeof shot.caption === 'string' ? shot.caption : title} loading="lazy" style={{ display: 'block', width: '100%', maxHeight: 360, objectFit: 'contain' }} />
        </a>
      ) : (
        <div style={{ height: 160, display: 'grid', placeItems: 'center', borderRadius: 10, border: `1.5px dashed ${DOC.line}`, color: DOC.muted, fontSize: 14, fontWeight: 700, background: '#fafbfa' }}>
          {accent ? 'See it in Storybook' : 'Nothing before'}
        </div>
      )}
      <figcaption style={{ marginTop: 8, fontSize: 13, lineHeight: '19px', color: DOC.body }}>
        {shot.caption}
        {(shot.to || shot.href) && (
          <>
            {' '}
            <DocLink to={shot.to} href={shot.href}>
              Open it
            </DocLink>
          </>
        )}
      </figcaption>
    </figure>
  );
}
