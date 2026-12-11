import { placementsOverlap, spanForRows, type Period } from '@shared/domain/geometry.ts';
import { diffDays, maxISO } from '@shared/domain/isoDate.ts';
import { insertPlacement, isFullLength, type LayoutRow, type LayoutSize, type LayoutStrip } from '@shared/domain/layout.ts';
import type { ChecksContext } from '@shared/domain/plantingChecks.ts';
import { occupancyPeriod, placementOf } from '@shared/domain/plantings.ts';
import type { SuggestionTarget } from '@shared/domain/suggestions.ts';
import type { Bed, PlantingListItem } from '@shared/types.ts';
import { defaultRows } from '../../plan/plantingForm.ts';
import type { PlacedPlanting } from '../../plan/plantingView.ts';
import { applyStrips, type LayoutDraft } from '../layoutDraft.ts';

/*
 * Az ágyás-munkalap tiszta (React nélküli) logikája: a kijelölés a napváltáskor, az új sáv
 * alapszélessége beszúrásnál, az „Ezen a helyen [év]” lánc és a javaslatlista kérése.
 */

/** Mire vonatkozik a panel. */
export type Selection =
  | { kind: 'none' }
  /** A napon szabad szakasz a tengely mentén: javaslat oda */
  | { kind: 'gap'; start: number; end: number }
  /** Új sáv („+ Új sáv”): szabad hely híján az `after` sáv (ennek híján az utolsó sor) mellé kerül */
  | { kind: 'new'; after: number | null }
  | { kind: 'strip'; id: number }
  /** Javaslat a sáv helyére: előtte (elővetemény), utána, vagy helyette */
  | { kind: 'before' | 'after' | 'replace'; id: number };

export const NONE: Selection = { kind: 'none' };

/** A javaslatlista fajtája: szabad hely, új sáv (szabad hellyel vagy beszúrással), a sáv előtt, után, helyette. */
export type SuggestMode = 'gap' | 'new' | 'insert' | 'before' | 'after' | 'replace';

/** A panel javaslatlistájának kérése: a javaslatmotor célja és az ellenőrzések, amelyekkel számol. */
export interface SuggestRequest {
  mode: SuggestMode;
  /** A motor célja (az ágyás, az év és a mai nap nélkül); null: sehogy sincs hely */
  target: Omit<SuggestionTarget, 'bed' | 'year' | 'today'> | null;
  /** Beszúrásnál a helycsinálás utáni kiosztással */
  ctx: ChecksContext;
  /** A sáv, amelynek a helyére (elé, után, helyette) a javaslat szól */
  strip?: PlantingListItem;
  /** Beszúrásnál ez után kerül az új sor (null: a végére) */
  after?: PlantingListItem | null;
}

/** „Ezen a helyen [év]”: a sáv helyén előtte és utána álló ültetések és a szabad idő. */
export interface PlaceChain {
  own: PlacedPlanting;
  before: PlacedPlanting[];
  after: PlacedPlanting[];
  freeBefore: Period | null;
  freeAfter: Period | null;
}

/** A beszúrási javaslat névleges szélessége (a szomszédok megállapításához; a valódi a növényé) */
const NOMINAL_CM = 30;
/** Ennyi szabad nap alatt nem kínál elő- vagy utóveteményt */
const MIN_FREE_DAYS = 14;

/**
 * A kijelölés a `d` napra váltáskor: a szabad hely kijelölése megszűnik, az elő- és utóvetemény
 * marad (a sáv idejéhez igazodik), a sáv akkor marad, ha az új napon is az ágyásban áll. Az
 * elhelyezésre váró (dátum vagy hely nélküli) ültetés egyik napon sem látszik az ágyásképen, így az
 * is marad, hogy a dátuma vagy a helye megadható legyen.
 */
export function selectionOnDay(cur: Selection, d: string, byId: Map<number, PlantingListItem>, bed: Bed): Selection {
  if (cur.kind === 'gap') return NONE;
  if (cur.kind !== 'strip' && cur.kind !== 'replace') return cur;
  const p = byId.get(cur.id);
  if (!p) return NONE;
  const period = occupancyPeriod(p);
  if (!period || !placementOf(p, bed)) return cur;
  return period.start <= d && d < period.end ? cur : NONE;
}

/**
 * Beszúrás szabad hely nélkül: a növény alapszélességével (kb. 60 cm-nyi sor), hely nélkül; a többi
 * sor arányosan enged. A javaslatból és a keresőből beszúrt sáv így egyforma széles.
 */
export function asInserted(item: PlantingListItem): PlantingListItem {
  const rows = defaultRows(item.row_spacing_cm);
  return {
    ...item,
    rows,
    axis_span_cm: spanForRows(rows, item.row_spacing_cm),
    axis_start_cm: null,
    cross_start_cm: null,
    cross_span_cm: null,
  };
}

/** „Ezen a helyen [év]”: ami a sáv helyén előtte és utána áll, és a szabad idő közvetlenül előtte és utána. */
export function placeChain(id: number, placed: PlacedPlanting[], year: number): PlaceChain | null {
  const own = placed.find((o) => o.id === id);
  if (!own) return null;
  const yearStart = `${year}-01-01`;
  const yearEnd = `${year + 1}-01-01`;
  const same = placed.filter(
    (o) => o.id !== id && placementsOverlap(o.placement, own.placement) && o.period.start < yearEnd && o.period.end > yearStart,
  );
  const byStartDay = (a: PlacedPlanting, b: PlacedPlanting) => a.period.start.localeCompare(b.period.start);
  const before = same.filter((o) => o.period.end <= own.period.start).sort(byStartDay);
  const after = same.filter((o) => o.period.start >= own.period.end).sort(byStartDay);
  const from = before.reduce((d, o) => maxISO(d, o.period.end), yearStart);
  const to = after[0]?.period.start ?? yearEnd;
  const roomy = (a: string, b: string) => a < b && diffDays(a, b) >= MIN_FREE_DAYS;
  return {
    own,
    before,
    after,
    freeBefore: own.period.start > yearStart && roomy(from, own.period.start) ? { start: from, end: own.period.start } : null,
    freeAfter: own.period.end < yearEnd && roomy(own.period.end, to) ? { start: own.period.end, end: to } : null,
  };
}

/** A javaslatlista kérésének bemenete: a munkalap állapota. */
export interface RequestInput {
  selection: Selection;
  ctx: ChecksContext;
  draft: LayoutDraft;
  bed: Bed;
  year: number;
  day: string;
  size: LayoutSize;
  byId: Map<number, PlantingListItem>;
  /** A napon szabad szakaszok */
  gaps: { start: number; end: number }[];
  /** A napi pillanatkép sávjai és sorai */
  strips: LayoutStrip[];
  rows: LayoutRow[];
  placed: PlacedPlanting[];
}

/** A panel javaslatlistájának kérése a kijelölésből (null: a kijelöléshez nem tartozik lista). */
export function suggestRequest(i: RequestInput): SuggestRequest | null {
  const { selection, ctx, draft, bed, year, day, size, byId, gaps, strips, rows, placed } = i;
  const from = `${year}-01-01`;
  const around = (id: number) => {
    const p = byId.get(id);
    const pl = p && placementOf(p, bed);
    const period = p && occupancyPeriod(p);
    if (!p || !pl || !period) return null;
    const cross = isFullLength(pl, size.cross) ? null : { start: pl.cross_start_cm, span: pl.cross_span_cm };
    return { p, period, base: { strip: { start: pl.axis_start_cm, span: pl.axis_span_cm }, cross, fill: true, whole: true } };
  };
  switch (selection.kind) {
    case 'gap':
      return {
        mode: 'gap',
        ctx,
        target: { strip: { start: selection.start, span: selection.end - selection.start }, cross: null, from, day, fill: false },
      };
    case 'new': {
      if (gaps.length) return { mode: 'new', ctx, target: { strip: null, cross: null, from, day, fill: false } };
      // Szabad hely nélkül: a kijelölt (ennek híján az utolsó) sor után, a többi sor arányos engedésével
      const after = selection.after != null && strips.some((x) => x.key === selection.after) ? selection.after : null;
      const res = insertPlacement({ size, span: NOMINAL_CM, period: null, on: day, occupants: placed, strips, selected: after });
      const afterItem = after != null ? byId.get(after) : rows.length ? byId.get(rows[rows.length - 1]!.keys[0]!) : null;
      if (!res) return { mode: 'insert', ctx, target: null, after: afterItem ?? null };
      const moved = res.strips ? applyStrips(draft, res.strips, bed) : draft;
      const insertCtx = { ...ctx, all: [...ctx.all.filter((p) => !byId.has(p.id)), ...moved.items] };
      return {
        mode: 'insert',
        ctx: insertCtx,
        target: { strip: null, cross: null, from, day, place: res.placement },
        after: afterItem ?? null,
      };
    }
    case 'before': {
      const a = around(selection.id);
      return a && { mode: 'before', ctx, strip: a.p, target: { ...a.base, from, until: a.period.start } };
    }
    case 'after': {
      const a = around(selection.id);
      return a && { mode: 'after', ctx, strip: a.p, target: { ...a.base, from: maxISO(from, a.period.end) } };
    }
    case 'replace': {
      const a = around(selection.id);
      return a && { mode: 'replace', ctx, strip: a.p, target: { ...a.base, from, day, excludeId: a.p.id } };
    }
    default:
      return null;
  }
}
