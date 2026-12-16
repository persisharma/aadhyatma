import {getSanatanTopics,getSanatanTopic,searchSanatanTopics,sanatanSources} from '../sanatan-parichay';
import {createSanatanLearningStore,decodeSanatanLearning} from '../sanatan-parichay/store';
describe('Sanatan Parichay content and learning',()=>{
 it('resolves approved introductions and complete source credits without public URLs',()=>{const topics=getSanatanTopics();expect(topics).toHaveLength(13);for(const t of topics){expect(getSanatanTopic(t.id)).toBe(t);expect(t.pages).toHaveLength(3);for(const p of t.pages)expect(p.every(Boolean)).toBe(true);for(const id of t.refs){expect(sanatanSources[id].edition).toBeTruthy();expect(sanatanSources[id].location).toBeTruthy();expect(sanatanSources[id]).not.toHaveProperty('url');}}expect(getSanatanTopic('missing')).toBeUndefined();});
 it('finds Hindi, English and Hinglish targets without unsupported answers',()=>{for(const [q,id] of [['स्वस्तिक','symbols'],['સ્વસ્તિક','symbols'],['ಸ್ವಸ್ತಿಕ','symbols'],['swastik kyu banate hain','symbols'],['how to draw swastika','symbols'],['swastik kaise banaye','symbols'],['स्वस्तिक कैसे बनाएँ','symbols'],['33 koti devta','thirty'],['das dikpal','dikpal'],['Tulasi','plants']])expect(searchSanatanTopics(q)[0]?.id).toBe(id);expect(searchSanatanTopics('lottery tomorrow')).toEqual([]);});
 it('validates persisted IDs and page bounds',()=>{expect(decodeSanatanLearning(JSON.stringify({version:1,saved:['symbols','bad','symbols'],resume:{id:'symbols',page:99},read:{symbols:[0,0,2,9],bad:[1]}}))).toEqual({saved:['symbols'],resume:null,read:{symbols:[0,2]}});});
 it('hydrates before serialized saves and restores an exact page after restart',async()=>{let stored:string|null=JSON.stringify({version:1,saved:['symbols'],resume:null,read:{}});const storage={getItem:jest.fn(async()=>stored),setItem:jest.fn(async(_k:string,v:string)=>{stored=v;})};const s=createSanatanLearningStore(storage);await Promise.all([s.toggleSaved('deity'),s.toggleSaved('graha'),s.resumeAt('dikpal',1)]);expect(s.getSnapshot().saved).toEqual(['symbols','deity','graha']);const cold=createSanatanLearningStore(storage);await cold.hydrate();expect(cold.getSnapshot().resume).toEqual({id:'dikpal',page:1});expect(cold.getSnapshot().read).toEqual({});await cold.readPage('dikpal',1);expect(cold.getSnapshot().read.dikpal).toEqual([1]);});
 it('preserves learning after failed hydration and writes',async()=>{const storage={getItem:jest.fn().mockRejectedValueOnce(Error('read')).mockResolvedValue(JSON.stringify({version:1,saved:['symbols']})),setItem:jest.fn().mockRejectedValueOnce(Error('write'))};const s=createSanatanLearningStore(storage);await expect(s.toggleSaved('deity')).rejects.toThrow();expect(storage.setItem).not.toHaveBeenCalled();await s.hydrate();await expect(s.toggleSaved('deity')).rejects.toThrow();expect(s.getSnapshot().saved).toEqual(['symbols']);});
});

test('rapid forward and Finish writes leave no stale resume page on restart', async () => {
  let stored: string | null = null;
  const storage = { getItem: async () => stored, setItem: async (_key: string, value: string) => { stored = value; } };
  const store = createSanatanLearningStore(storage);
  await Promise.all([store.readPage('symbols', 0, false, 1), store.readPage('symbols', 1, false, 2),
    store.readPage('symbols', 2, true)]);
  const persisted = decodeSanatanLearning(stored);
  expect(persisted.read.symbols).toEqual([0, 1, 2]);
  expect(persisted.resume).toBeNull();
});
