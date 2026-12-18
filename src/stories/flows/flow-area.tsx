import { DOC, DocLink, DocTable, P, Section } from '../docs-kit/docs-kit';
import { FlowCanvas } from './flow-map/flow-canvas';
import { shotEntry, shotHref } from './flow-map/flow-data';
import { EDGE_CASES, FLOWS } from './flow-journeys';
import type { EdgeCell, FlowArea } from './flow-journeys';

/**
 * One area's flow page body (Prototypes › Alt › Flows): the tablet map, the phone map, then every
 * edge case with where to see it on each device. The maps and the table read the same data
 * (`flow-journeys.ts`), so they can't disagree.
 */
export function FlowAreaMaps({ area, phoneFirst = false }: { area: FlowArea; phoneFirst?: boolean }) {
  const { tablet, phone } = FLOWS[area];
  const tabletMap = (
    <Section key="tablet" title="On the tablet" intro="The Clover Mini counter terminal, in Alt. Pick a flow at the top left; amber screens are edge cases, dashed ones aren't in the prototype yet.">
      <FlowCanvas journeys={tablet} height={720} />
    </Section>
  );
  const phoneMap = (
    <Section key="phone" title="On the phone" intro="The handheld. Alt doesn't change the phone yet, so these are today's phone screens; steps the phone doesn't have are marked Tablet only.">
      <FlowCanvas journeys={phone} height={820} />
    </Section>
  );
  return (
    <>
      {phoneFirst ? [phoneMap, tabletMap] : [tabletMap, phoneMap]}
      <EdgeCaseTable area={area} />
    </>
  );
}

function Cell({ cell }: { cell: EdgeCell }) {
  if (typeof cell === 'object') return <span style={{ color: DOC.muted }}>○ {cell.none}</span>;
  const href = shotHref(cell);
  const label = shotEntry(cell).story ? 'See it in Storybook' : 'Open in the prototype';
  return <span>✓ {href ? <DocLink href={href}>{label}</DocLink> : label}</span>;
}

export function EdgeCaseTable({ area }: { area: FlowArea }) {
  const rows = EDGE_CASES[area];
  const shown = rows.filter((r) => typeof r.tablet === 'string' || typeof r.phone === 'string').length;
  return (
    <Section title="Edge cases" intro={`${rows.length} edge cases; ${shown} can be seen on at least one device today. ✓ opens the screen; ○ says why there isn't one.`}>
      <DocTable
        columns={['Flow', 'Edge case', 'Tablet', 'Phone']}
        widths={[60, '34%', '30%', '30%']}
        rows={rows.map((r) => [<strong key="f">{r.flow}</strong>, r.edge, <Cell key="t" cell={r.tablet} />, <Cell key="p" cell={r.phone} />])}
      />
      <P style={{ marginTop: 12 }}>
        Card declined and offline are on every map that takes payment, as placeholders: the prototype's reader always approves and is always online. They are the first edge cases to design.
      </P>
    </Section>
  );
}
