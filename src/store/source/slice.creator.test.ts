import { createSource, editSource, fetchSourcesSaga } from './slice';
import reducer, { initialState } from './slice';
import { APIUser } from '@/apis/user';
import { Source } from '@/interfaces';

/**
 * 阶段3合同测试：slice 对临时标签与后续响应合并时不丢失 creator。
 * createSourceWorker 顺序：
 *   1. createSource(临时 source, creatorId/creator 为 null)
 *   2. 成功后 editSource({ ...toLowerCamelCase(响应), id: tempID, newID: data.id })
 * editSourceWorker 成功后 editSource({ ...toLowerCamelCase(响应) })。
 */

const testUser = {
  id: 'user-1',
  name: 'Alice',
  has_avatar: false,
} as unknown as APIUser;

const tempSource: Source = {
  id: 'temp-1',
  x: 0,
  y: 0,
  content: '',
  positionType: 0,
  translations: [],
  hasOtherLanguageTranslation: false,
  tips: [],
  isTemp: true,
  focus: false,
  selecting: false,
  labelStatus: 'creating',
  proodreadContentStatuses: {},
  creatorId: null,
  creator: null,
};

/** 模拟后端 create 响应（snake_case，人工打标后认证 actor） */
const createResponse = {
  id: 'real-1',
  x: 0,
  y: 0,
  content: '',
  position_type: 0,
  translations: [],
  tips: [],
  has_other_language_translation: false,
  creator_id: 'user-1',
  creator: { id: 'user-1', name: 'Alice', has_avatar: false },
};

// saga 内的 toLowerCamelCase 等价映射结果（测试直接使用映射后的形状）
const createResponseMapped = {
  id: createResponse.id,
  positionType: createResponse.position_type,
  creatorId: createResponse.creator_id,
  creator: testUser,
};

/** 模拟后端 edit 响应：合同规定 edit 不认领/不覆盖 creator，但会回传原值 */

describe('source slice 合并保留 creator（阶段3合同）', () => {
  test('临时标签创建成功：newID 替换 id，creator 从响应合入', () => {
    let state = reducer(initialState, createSource(tempSource));
    expect(state.sources[0].creatorId).toBeNull();

    const mapped = createResponseMapped;
    state = reducer(
      state,
      editSource({
        ...mapped,
        id: 'temp-1',
        newID: mapped.id,
        labelStatus: 'pending',
        isTemp: false,
        focus: false,
      }),
    );
    expect(state.sources).toHaveLength(1);
    expect(state.sources[0].id).toBe('real-1');
    expect(state.sources[0].creatorId).toBe('user-1');
    expect(state.sources[0].creator?.name).toBe('Alice');
    expect(state.sources[0].isTemp).toBe(false);
    expect(state.sources[0].labelStatus).toBe('pending');
  });

  test('后续 edit 响应合并不丢 creator', () => {
    // 先用 create 响应合入 creator（同第一个用例的 saga 行为）
    let state = reducer(initialState, createSource(tempSource));
    state = reducer(
      state,
      editSource({
        id: 'temp-1',
        newID: 'real-1',
        creatorId: 'user-1',
        creator: testUser,
        labelStatus: 'pending',
        isTemp: false,
        focus: false,
      }),
    );
    expect(state.sources[0].creatorId).toBe('user-1');
    // edit 返回部分字段（合同：edit/move/reorder 不认领和覆盖 creator）
    const partial = {
      id: 'real-1',
      positionType: 1,
      creatorId: 'user-1',
      creator: testUser,
    };
    state = reducer(state, editSource(partial));
    expect(state.sources[0].creatorId).toBe('user-1');
    expect(state.sources[0].creator?.name).toBe('Alice');
    expect(state.sources[0].positionType).toBe(1);
  });

  test('edit 响应缺 creator 字段时（旧后端兼容）不覆盖已有 creator', () => {
    let state = reducer(initialState, createSource(tempSource));
    state = reducer(
      state,
      editSource({
        id: 'temp-1',
        creatorId: 'user-1',
        creator: testUser,
      }),
    );
    state = reducer(state, editSource({ id: 'temp-1', positionType: 1 }));
    expect(state.sources[0].creatorId).toBe('user-1');
    expect(state.sources[0].creator?.name).toBe('Alice');
  });

  test('fetchSourcesSaga reducer 为空操作（数据经 saga 走 toLowerCamelCase）', () => {
    const state = reducer(
      initialState,
      fetchSourcesSaga({ fileID: 'f1', targetID: 't1' }),
    );
    expect(state.sources).toEqual([]);
  });
});
