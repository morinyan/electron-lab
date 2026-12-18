import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { ACTIONS } from '../shared/contracts';
import { BUSINESS_ACTIONS } from '../shared/business-contracts';
import { businessLabDefinitions } from '../shared/business-labs';
import {
  businessScenarios,
  businessFeatures,
  scenarioFeatureLinks,
  scenarioGroups,
  featureGroups,
  businessLabIds,
  businessReferenceSources,
} from '../shared/business-catalog';
import { lessons } from '../src/data/curriculum';
import { hybridTechnologies } from '../src/data/hybrid';

const projectRoot = fileURLToPath(new URL('..', import.meta.url));
const scenarioIds = new Set(businessScenarios.map((entry) => entry.id));
const featureIds = new Set(businessFeatures.map((entry) => entry.id));
const labIds = new Set<string>(businessLabIds);
const readSource = (filename: string) => readFileSync(path.join(projectRoot, filename), 'utf8');
const uniqueIds = (values: { id: string }[], label: string) => {
  assert.equal(
    new Set(values.map((entry) => entry.id)).size,
    values.length,
    label + ': duplicate ID',
  );
  for (const entry of values)
    assert.match(entry.id, /^[a-z0-9][a-z0-9-]*$/, label + ': ' + entry.id);
};

test('business taxonomy covers the requested product families with stable distinct identifiers', () => {
  assert.ok(businessScenarios.length >= 40);
  assert.ok(businessFeatures.length >= 100);
  for (const [label, values] of [
    ['scenarios', businessScenarios],
    ['features', businessFeatures],
    ['scenario groups', scenarioGroups],
    ['feature groups', featureGroups],
    ['references', businessReferenceSources],
  ] as const)
    uniqueIds(values, label);
  const requested = [
    'office',
    'im',
    'meeting',
    'editor',
    'browser',
    'image',
    'video',
    'music',
    'agent',
    'calendar',
    'maintenance',
    'video-edit',
    'painting',
    'notes',
    'game',
    'terminal',
  ];
  for (const id of requested) assert.ok(scenarioIds.has(id), 'Missing requested scenario ' + id);
  const sceneGroups = new Set(scenarioGroups.map((entry) => entry.id));
  const capabilityGroups = new Set(featureGroups.map((entry) => entry.id));
  for (const entry of businessScenarios) assert.ok(sceneGroups.has(entry.group), entry.id);
  for (const entry of businessFeatures) assert.ok(capabilityGroups.has(entry.group), entry.id);
});

test('many-to-many relationships have no dangling or duplicate edges and no orphan features', () => {
  const pairs = new Set<string>();
  const coveredFeatures = new Set<string>();
  for (const link of scenarioFeatureLinks) {
    assert.ok(scenarioIds.has(link.scenarioId), 'Unknown scenario ' + link.scenarioId);
    assert.ok(featureIds.has(link.featureId), 'Unknown feature ' + link.featureId);
    assert.ok(['core', 'support', 'advanced'].includes(link.role));
    const pair = link.scenarioId + ':' + link.featureId;
    assert.ok(!pairs.has(pair), 'Duplicate relation ' + pair);
    pairs.add(pair);
    coveredFeatures.add(link.featureId);
  }
  for (const id of featureIds) assert.ok(coveredFeatures.has(id), 'Unmapped feature ' + id);
  for (const entry of businessScenarios) {
    const links = scenarioFeatureLinks.filter((link) => link.scenarioId === entry.id);
    assert.ok(
      links.some((link) => link.role === 'core'),
      'No core workflow in ' + entry.id,
    );
    assert.ok(
      links.filter((link) => link.role !== 'advanced').length >= 10,
      'Insufficient coverage ' + entry.id,
    );
  }
});

test('representative business goals map to the expected domain capabilities', () => {
  const expectations: Record<string, string[]> = {
    office: ['rich-text', 'print-pdf'],
    spreadsheet: ['sheet-grid', 'sheet-formulas'],
    im: ['messages', 'send-queue', 'receipts'],
    meeting: ['calls', 'screen-share'],
    calendar: ['calendar', 'recurrence'],
    editor: ['syntax', 'completion'],
    browser: ['browser-navigation', 'navigation-security'],
    image: ['raster-transform'],
    painting: ['brushes', 'canvas-history'],
    'video-edit': ['timeline', 'encode-export'],
    agent: ['agent-plan', 'tool-approval'],
    finance: ['ledger'],
    maps: ['geospatial'],
    terminal: ['terminal'],
    game: ['game-loop'],
    security: ['malware', 'signature-updates'],
  };
  for (const [scenarioId, expected] of Object.entries(expectations))
    for (const featureId of expected)
      assert.ok(
        scenarioFeatureLinks.some(
          (link) => link.scenarioId === scenarioId && link.featureId === featureId,
        ),
        scenarioId + ' needs ' + featureId,
      );
  const desktopNeeds = [
    'menus',
    'notifications',
    'shortcuts',
    'tray',
    'accessibility',
    'updates',
    'packaging',
    'logs',
    'crash-recovery',
    'sandbox',
  ];
  for (const id of desktopNeeds)
    assert.ok(featureIds.has(id), 'Missing common desktop capability ' + id);
});

test('lesson and technology references point to existing curricula and real source files', () => {
  const lessonIds = new Set(lessons.map((entry) => entry.id));
  const technologyIds = new Set(hybridTechnologies.map((entry) => entry.id));
  for (const entry of businessFeatures) {
    assert.ok(entry.description.length >= 12, entry.id);
    assert.ok(entry.flow.length >= 3, entry.id + ': missing implementation flow');
    assert.ok(entry.acceptance.length >= 2, entry.id + ': missing verification target');
    assert.ok(entry.sourceFiles.length > 0, entry.id + ': missing source');
    for (const id of entry.lessonIds)
      assert.ok(lessonIds.has(id), entry.id + ': unknown lesson ' + id);
    for (const id of entry.technologyIds)
      assert.ok(technologyIds.has(id), entry.id + ': unknown technology ' + id);
    for (const filename of entry.sourceFiles) {
      assert.ok(!path.isAbsolute(filename) && !filename.split('/').includes('..'), filename);
      assert.ok(
        statSync(path.join(projectRoot, filename)).isFile(),
        entry.id + ': source must be a file ' + filename,
      );
    }
  }
});

test('action buttons use exposed IPC capabilities with a real main-process registration', () => {
  const exposed = new Set<string>([...ACTIONS, ...BUSINESS_ACTIONS]);
  const registrations = [
    'electron/core.ts',
    'electron/native.ts',
    'electron/hybrid-runtime.ts',
    'electron/updater.ts',
    'electron/business.ts',
  ]
    .map(readSource)
    .join('\n');
  const normalizedRegistrations = [...registrations]
    .filter((character) => character.trim())
    .join('');
  for (const entry of businessFeatures)
    for (const action of entry.actions ?? []) {
      assert.ok(exposed.has(action.action), entry.id + ': unexposed action ' + action.action);
      assert.ok(
        normalizedRegistrations.includes("register('" + action.action + "'") ||
          normalizedRegistrations.includes('register("' + action.action + '"'),
        entry.id + ': missing handler ' + action.action,
      );
      assert.ok(action.label.trim().length > 0);
    }
  for (const entry of businessFeatures.filter((feature) => feature.implementation === 'guide'))
    assert.equal(
      entry.actions?.length ?? 0,
      0,
      entry.id + ': a guide must not advertise an executable action',
    );
});

test('all ten representative lab IDs match the actual lab registry and are reachable from scenarios', () => {
  assert.deepEqual(new Set(businessLabDefinitions.map((entry) => entry.id)), labIds);
  const mapped = new Set<string>();
  for (const entry of businessScenarios) {
    assert.ok(entry.personas.length > 0 && entry.typicalJourney.length >= 4);
    assert.ok(entry.constraints.length >= 2);
    for (const id of entry.labIds) {
      assert.ok(labIds.has(id), entry.id + ': invalid lab ' + id);
      mapped.add(id);
    }
  }
  assert.deepEqual(mapped, labIds);
  for (const entry of businessFeatures) {
    if (entry.labId) {
      assert.ok(labIds.has(entry.labId), entry.id);
      assert.equal(entry.implementation, 'lab');
    }
    if (entry.implementation === 'lab')
      assert.ok(entry.labId, entry.id + ': lab implementation needs an entry');
  }
  const byId = new Map(businessFeatures.map((entry) => [entry.id, entry]));
  assert.equal(byId.get('calls')?.implementation, 'conditional');
  assert.equal(byId.get('timeline')?.implementation, 'guide');
  assert.equal(byId.get('terminal')?.labId, 'terminal');
  assert.equal(byId.get('agent-plan')?.labId, 'agent');
});

test('scenario examples reference primary research sources with recorded evidence', () => {
  const knownUrls = new Set(businessReferenceSources.map((entry) => entry.url));
  assert.ok(businessReferenceSources.length >= 20);
  for (const entry of businessReferenceSources) {
    assert.equal(new URL(entry.url).protocol, 'https:');
    assert.ok(Number.isFinite(Date.parse(entry.checkedAt)));
    assert.ok(entry.evidence.length >= 12);
  }
  for (const entry of businessScenarios) {
    assert.ok(entry.examples.length > 0, entry.id + ': missing primary example');
    for (const example of entry.examples)
      assert.ok(knownUrls.has(example.url), entry.id + ': unknown research URL');
  }
});

test('the checked-in learning guide contains each scenario, feature and lab from the catalog', () => {
  const guide = readSource('docs/BUSINESS_SCENARIOS.md');
  const quote = String.fromCharCode(96);
  for (const entry of [...businessScenarios, ...businessFeatures])
    assert.ok(guide.includes(quote + entry.id + quote), 'Documentation missing ' + entry.id);
  for (const id of labIds)
    assert.ok(guide.includes(quote + id + quote), 'Documentation missing lab ' + id);
});
