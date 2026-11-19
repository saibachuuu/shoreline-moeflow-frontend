import { createSource, editSource } from './slice';
import reducer, { initialState } from './slice';
import { APIUser } from '@/apis/user';
import { Source } from '@/interfaces';
import { toLowerCamelCase } from '@/utils';

/**
 * 阶段3合同测试：slice 对临时标签与后续响应合并时不丢失 creator。
 * createSourceWorker 顺序：
 *   1. createSource(临时 source, creatorId/creator 为 null)
 *   2. 成功后 editSource({ ...toLowerCamelCase(响应), id: tempID, newID: data.id })
 * editSourceWorker 成功后 editSource({ ...toLowerCamelCase(响应) })。
 */

/** 合法完整的公开 UserView fixture（camelCase，与 APIUser 一致） */
const testUser: APIUser = {
  id: 'user-1',
  name: 'Alice',
  signature: '',
  avatar: '',
  hasAvatar: false,
  admin: false,
  locale: { id: 'zh', name: 'zh', intro: '' },
};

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
  creator: {
    id: 'user-1',
    name: 'Alice',
    signature: '',
    avatar: '',
    has_avatar: false,
    admin: false,
    locale: { id: 'zh', name: 'zh', intro: '' },
  },
};

/** 模拟后端 edit 响应：合同规定 edit 不认领/不覆盖 creator，但会回传原值 */
const editResponse = {
  id: 'real-1',
  position_type: 1,
  creator_id: 'user-1',
  creator: {
    id: 'user-1',
    name: 'Alice',
    signature: '',
    avatar: '',
    has_avatar: false,
    admin: false,
    locale: { id: 'zh', name: 'zh', intro: '' },
  },
};

/** 与 saga 一致：响应经真实 toLowerCamelCase 后作为 editSource payload */
const asPayload = (response: object) =>
  toLowerCamelCase(response) as Partial<Source> & {
    id: string;
    newID?: string;
  };

describe('source slice 合并保留 creator（阶段3合同）', () => {
  test('临时标签创建成功：真实 toLowerCamelCase 映射后 newID 替换 id，creator 合入', () => {
    let state = reducer(initialState, createSource(tempSource));
    expect(state.sources[0].creatorId).toBeNull();

    state = reducer(
      state,
      editSource({
        ...asPayload(createResponse),
        id: 'temp-1',
        newID: 'real-1',
        labelStatus: 'pending',
        isTemp: false,
        focus: false,
      }),
    );
    expect(state.sources).toHaveLength(1);
    expect(state.sources[0].id).toBe('real-1');
    expect(state.sources[0].creatorId).toBe('user-1');
    expect(state.sources[0].creator?.name).toBe('Alice');
    expect(state.sources[0].creator?.hasAvatar).toBe(false);
    expect(state.sources[0].isTemp).toBe(false);
    expect(state.sources[0].labelStatus).toBe('pending');
  });

  test('后续 edit 响应（真实映射）合并不丢 creator', () => {
    let state = reducer(initialState, createSource(tempSource));
    // 先按 create 流程合入 creator
    state = reducer(
      state,
      editSource({
        ...asPayload(createResponse),
        id: 'temp-1',
        newID: 'real-1',
        labelStatus: 'pending',
        isTemp: false,
        focus: false,
      }),
    );
    expect(state.sources[0].creatorId).toBe('user-1');
    // edit 响应同样走 toLowerCamelCase（editSourceWorker 实际路径）
    state = reducer(state, editSource(asPayload(editResponse)));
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

  test('creator_id 与 creator 显式为 null 的响应合入后保持 null（不误认领）', () => {
    let state = reducer(initialState, createSource(tempSource));
    // 按 create 流程合入 creator 并用 newID 换成真实 ID
    state = reducer(
      state,
      editSource({
        id: 'temp-1',
        newID: 'real-1',
        creatorId: 'user-1',
        creator: testUser,
        isTemp: false,
        labelStatus: 'pending',
      }),
    );
    expect(state.sources[0].creatorId).toBe('user-1');
    // 导入/自动 OCR 等无名场景：后端回传显式 null（无 u 字段的旧数据经
    // getSources 返回 null），合入后 source 保持无名，不误认领给其他人
    state = reducer(
      state,
      editSource(
        asPayload({
          id: 'real-1',
          position_type: 1,
          creator_id: null,
          creator: null,
        }),
      ),
    );
    expect(state.sources[0].creatorId).toBeNull();
    expect(state.sources[0].creator).toBeNull();
    expect(state.sources[0].positionType).toBe(1);
  });
});
