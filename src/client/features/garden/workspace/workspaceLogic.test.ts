import { describe, expect, it } from 'vitest';
import { bedAxes } from '@shared/domain/geometry.ts';
import { freeOnDay, layoutRows } from '@shared/domain/layout.ts';
import type { ChecksContext } from '@shared/domain/plantingChecks.ts';
import { blankPlanting } from '@shared/domain/plantings.ts';
import type { Bed, PlantingListItem } from '@shared/types.ts';
import { placedInBed } from '../../plan/plantingView.ts';
import { stripsAt, type LayoutDraft } from '../layoutDraft.ts';
import { asInserted, NONE, placeChain, selectionOnDay, suggestRequest, type Selection } from './workspaceLogic.ts';

const bed: Bed = {
  id: 1, garden_id: 1, name: 'Emelt 1', color: 'green', length_cm: 200, width_cm: 80, row_direction: 'hosszaban',
  pos_x_cm: null, pos_y_cm: null, rotation_deg: 0, bed_type: 'emelt', sun: null, soil: null, irrigation: null,
  notes: null, active_from_year: null, active_to_year: null, sort_order: 0,
};
const sown = (id: number, sow: string, end: string, o: Partial<PlantingListItem> = {}): PlantingListItem => ({
  ...blankPlanting(), id, year: 2027, bed_id: 1, plant_id: id, plant_name: `Növény ${id}`, method: 'helyrevetes',
  row_spacing_cm: 20, rows: 2, axis_start_cm: 0, axis_span_cm: 40, plan_sow_date: sow, plan_end_date: end, ...o,
});
// ugyanazon a helyen egymás után: elővetemény, fővetemény, utóvetemény; mellette egy egész éves sáv
const early = sown(1, '2027-03-20', '2027-05-01');
const main = sown(2, '2027-05-10', '2027-08-01');
const late = sown(3, '2027-09-01', '2027-10-15');
const side = sown(4, '2027-03-01', '2027-11-01', { axis_start_cm: 40, axis_span_cm: 40 });
const items = [early, main, late, side];
const byId = new Map(items.map((p) => [p.id, p]));

describe('kijelölés napváltáskor', () => {
  const on = (cur: Selection, d: string, list = items) => selectionOnDay(cur, d, new Map(list.map((p) => [p.id, p])), bed);

  it('a sáv marad, ha az új napon is az ágyásban áll, különben megszűnik', () => {
    expect(on({ kind: 'strip', id: 2 }, '2027-07-01')).toEqual({ kind: 'strip', id: 2 });
    expect(on({ kind: 'strip', id: 2 }, '2027-04-12')).toBe(NONE);
    expect(on({ kind: 'replace', id: 2 }, '2027-04-12')).toBe(NONE);
  });

  it('a szabad hely kijelölése megszűnik, az elő- és utóvetemény kérése marad', () => {
    expect(on({ kind: 'gap', start: 0, end: 40 }, '2027-07-01')).toBe(NONE);
    expect(on({ kind: 'before', id: 2 }, '2027-04-12')).toEqual({ kind: 'before', id: 2 });
  });

  it('az elhelyezésre váró (dátum vagy hely nélküli) ültetés kijelölve marad', () => {
    const dateless = sown(5, '', '', { plan_sow_date: null, plan_end_date: null, axis_start_cm: null, axis_span_cm: null });
    const placeless = sown(6, '2027-05-15', '2027-10-10', { axis_start_cm: null, axis_span_cm: null });
    expect(on({ kind: 'strip', id: 5 }, '2027-07-01', [dateless])).toEqual({ kind: 'strip', id: 5 });
    expect(on({ kind: 'strip', id: 6 }, '2027-04-12', [placeless])).toEqual({ kind: 'strip', id: 6 });
  });

  it('a közben törölt ültetés kijelölése megszűnik', () => {
    expect(on({ kind: 'strip', id: 99 }, '2027-07-01')).toBe(NONE);
  });
});

describe('beszúrás szabad hely nélkül', () => {
  it('kb. 60 cm-nyi sor a sortávval, hely nélkül', () => {
    const p = asInserted(sown(7, '2027-05-10', '2027-08-01', { row_spacing_cm: 25, rows: 1, axis_span_cm: 25 }));
    expect([p.rows, p.axis_span_cm]).toEqual([2, 50]);
    expect([p.axis_start_cm, p.cross_start_cm, p.cross_span_cm]).toEqual([null, null, null]);
  });

  it('sortáv nélkül egy sor', () => {
    expect(asInserted(sown(7, '2027-05-10', '2027-08-01', { row_spacing_cm: null })).rows).toBe(1);
  });
});

describe('ezen a helyen', () => {
  const placed = placedInBed(items, bed);

  it('előtte és utána ugyanott álló ültetések; a szomszéd sáv nem tartozik ide', () => {
    const c = placeChain(2, placed, 2027)!;
    expect(c.before.map((o) => o.id)).toEqual([1]);
    expect(c.after.map((o) => o.id)).toEqual([3]);
  });

  it('a szabad idő csak 14 naptól számít', () => {
    const c = placeChain(2, placed, 2027)!;
    // máj. 1. – máj. 10.: 9 nap, nem elég
    expect(c.freeBefore).toBeNull();
    expect(c.freeAfter).toEqual({ start: '2027-08-01', end: '2027-09-01' });
  });

  it('az év elejétől és végéig tartó szabad idő', () => {
    const c = placeChain(1, placed, 2027)!;
    expect(c.freeBefore).toEqual({ start: '2027-01-01', end: '2027-03-20' });
    expect(placeChain(3, placed, 2027)!.freeAfter).toEqual({ start: '2027-10-15', end: '2028-01-01' });
  });

  it('hely nélküli ültetésnél nincs lánc', () => {
    expect(placeChain(99, placed, 2027)).toBeNull();
  });
});

describe('a javaslatlista kérése', () => {
  const ctx = { all: items } as unknown as ChecksContext;
  const draft: LayoutDraft = { items, deleted: [], nextId: -1, rowBase: {} };
  const size = bedAxes(bed);
  const request = (selection: Selection, day: string) => {
    const strips = stripsAt(draft, bed, 2027, day);
    const placed = placedInBed(items, bed);
    return suggestRequest({
      selection, ctx, draft, bed, year: 2027, day, size, byId,
      gaps: freeOnDay(placed, size, day), strips, rows: layoutRows(strips), placed,
    });
  };

  it('szabad helyre a szakasz szélességével', () => {
    const r = request({ kind: 'gap', start: 0, end: 40 }, '2027-08-15')!;
    expect(r.mode).toBe('gap');
    expect(r.target?.strip).toEqual({ start: 0, span: 40 });
  });

  it('új sáv: szabad hely mellett a helyek közé, tele ágyásban beszúrással az utolsó sor után', () => {
    expect(request({ kind: 'new', after: null }, '2027-08-15')!.mode).toBe('new');
    const r = request({ kind: 'new', after: null }, '2027-07-01')!;
    expect(r.mode).toBe('insert');
    expect(r.after?.id).toBe(4);
    expect(r.target?.place).toBeDefined();
  });

  it('elővetemény a sáv kezdetéig, csere a sáv nélkül', () => {
    const before = request({ kind: 'before', id: 2 }, '2027-07-01')!;
    expect([before.mode, before.strip?.id, before.target?.until]).toEqual(['before', 2, '2027-05-10']);
    const replace = request({ kind: 'replace', id: 2 }, '2027-07-01')!;
    expect([replace.mode, replace.target?.excludeId]).toEqual(['replace', 2]);
  });

  it('kijelölés nélkül nincs lista', () => {
    expect(request(NONE, '2027-07-01')).toBeNull();
  });
});
