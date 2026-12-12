import { expect, it } from 'vitest';
import { DEFAULT_QUESTIONS } from './data/questions';
import { decryptFamily, encryptFamily, newKey, type FamilyData } from './family';
import { DEFAULT_SETTINGS } from './game/logic';

it('chiffre et déchiffre les données famille, et refuse une mauvaise clé', async () => {
  const data: FamilyData = {
    version: '2026-12-20T20:00:00.000Z',
    roster: [{ id: 'a', name: 'Mamie Jo', emoji: '🎅', difficulties: [1] }],
    settings: DEFAULT_SETTINGS,
    questions: [...DEFAULT_QUESTIONS, { id: 'p1', category: 'Famille', difficulty: 1, question: 'Où est né Hugo ?', answer: 'Nancy', forPlayers: ['Hugo'] }],
  };
  const key = newKey();
  const enc = await encryptFamily(data, key);
  expect(enc).not.toContain('Hugo');
  expect(await decryptFamily(enc, key)).toEqual(data);
  await expect(decryptFamily(enc, newKey())).rejects.toThrow();
});
