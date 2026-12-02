<script setup lang="ts">
import { ref, onMounted } from "vue";
import { message } from "@/utils/message";
import songCover from "@/assets/song.jpg";
import {
  getPlaylistSongs,
  addSongToPlaylist,
  removeSongFromPlaylist,
  getSongList
} from "@/api/system";

interface Props {
  playlistId: number;
  playlistTitle: string;
}

const props = withDefaults(defineProps<Props>(), {
  playlistId: 0,
  playlistTitle: ""
});

// --- 歌单内歌曲 ---
const mySongs = ref<any[]>([]);
const myLoading = ref(false);
const mySearch = ref("");

// --- 可添加歌曲 ---
const poolSongs = ref<any[]>([]);
const poolLoading = ref(false);
const poolSearch = ref("");
const poolTotal = ref(0);
const poolPage = ref(1);
const poolSize = 10;

const addingId = ref<number | null>(null);

// ==================== 歌单内歌曲 ====================

async function loadMySongs() {
  myLoading.value = true;
  try {
    const res = await getPlaylistSongs(props.playlistId);
    mySongs.value = res.code === 0 && Array.isArray(res.data) ? res.data : [];
  } catch {
    mySongs.value = [];
  } finally {
    myLoading.value = false;
  }
}

function handleMySearch() {
  // 前端过滤
  loadMySongs();
}

function filteredMySongs() {
  const kw = mySearch.value.trim().toLowerCase();
  if (!kw) return mySongs.value;
  return mySongs.value.filter(
    s => s.songName?.toLowerCase().includes(kw) || s.artistName?.toLowerCase().includes(kw)
  );
}

async function handleRemove(song: any) {
  try {
    const res = await removeSongFromPlaylist(props.playlistId, song.songId);
    if (res.code === 0) {
      message(`已移除「${song.songName}」`, { type: "success" });
      mySongs.value = mySongs.value.filter(s => s.songId !== song.songId);
    } else {
      message(res.message || "移除失败", { type: "error" });
    }
  } catch {
    message("移除歌曲失败", { type: "error" });
  }
}

// ==================== 可添加歌曲 ====================

async function loadPoolSongs(page = 1) {
  poolLoading.value = true;
  try {
    const params: Record<string, any> = { pageNum: page, pageSize: poolSize };
    const kw = poolSearch.value.trim();
    if (kw) params.songName = kw;

    const res = await getSongList(params);
    if (res.code === 0 && res.data?.items) {
      const existIds = new Set(mySongs.value.map(s => s.songId));
      poolSongs.value = res.data.items.filter((s: any) => !existIds.has(s.songId));
      poolTotal.value = res.data.total || 0;
    } else {
      poolSongs.value = [];
      poolTotal.value = 0;
    }
  } catch {
    poolSongs.value = [];
    poolTotal.value = 0;
    message("加载歌曲失败", { type: "error" });
  } finally {
    poolLoading.value = false;
  }
}

function handlePoolSearch() {
  poolPage.value = 1;
  loadPoolSongs(1);
}

function handlePoolClear() {
  poolPage.value = 1;
  loadPoolSongs(1);
}

function handlePoolPageChange(page: number) {
  poolPage.value = page;
  loadPoolSongs(page);
}

async function handleAdd(song: any) {
  addingId.value = song.songId;
  try {
    const res = await addSongToPlaylist(props.playlistId, song.songId);
    if (res.code === 0) {
      message(`已添加「${song.songName}」`, { type: "success" });
      mySongs.value.push(song);
      poolSongs.value = poolSongs.value.filter(s => s.songId !== song.songId);
    } else {
      message(res.message || "添加失败", { type: "error" });
    }
  } catch {
    message("添加歌曲失败", { type: "error" });
  } finally {
    addingId.value = null;
  }
}

// ==================== 初始化 ====================

onMounted(() => {
  loadMySongs().then(() => loadPoolSongs(1));
});
</script>

<template>
  <div class="flex flex-col gap-0" style="max-height: 68vh">
    <!-- ========== 上半：歌单内歌曲 ========== -->
    <div class="rounded-t-lg border border-b-0 border-gray-200 bg-gray-50/60">
      <div class="flex items-center justify-between border-b border-gray-200 px-4 py-2.5">
        <span class="text-sm font-semibold text-gray-700">
          歌单歌曲
          <el-tag size="small" type="primary" effect="plain" round class="ml-1.5">
            {{ mySongs.length }}
          </el-tag>
        </span>
        <el-input
          v-model="mySearch"
          placeholder="筛选"
          clearable
          class="!w-40"
          size="small"
        >
          <template #prefix>
            <span class="i-ri-search-line text-gray-400" />
          </template>
        </el-input>
      </div>
      <el-table
        v-loading="myLoading"
        :data="filteredMySongs()"
        size="small"
        max-height="180"
        stripe
        :header-cell-style="{ background: 'transparent', fontWeight: 500 }"
      >
        <el-table-column label="" width="52" align="center">
          <template #default="{ row }">
            <el-image
              fit="cover"
              :src="row.coverUrl || songCover"
              class="h-8 w-8 rounded"
              preview-teleported
              :preview-src-list="row.coverUrl ? [row.coverUrl] : []"
            >
              <template #error>
                <img :src="songCover" class="h-8 w-8 rounded object-cover" />
              </template>
            </el-image>
          </template>
        </el-table-column>
        <el-table-column prop="songName" label="歌曲" min-width="140" show-overflow-tooltip />
        <el-table-column prop="artistName" label="歌手" min-width="100" show-overflow-tooltip />
        <el-table-column prop="album" label="专辑" min-width="120" show-overflow-tooltip>
          <template #default="{ row }">
            <span class="text-gray-400">{{ row.album || '-' }}</span>
          </template>
        </el-table-column>
        <el-table-column label="" width="64" align="center" fixed="right">
          <template #default="{ row }">
            <el-popconfirm
              :title="`移除「${row.songName}」？`"
              confirm-button-text="移除"
              @confirm="handleRemove(row)"
            >
              <template #reference>
                <el-button type="danger" link size="small">移除</el-button>
              </template>
            </el-popconfirm>
          </template>
        </el-table-column>
      </el-table>
      <div
        v-if="!myLoading && filteredMySongs().length === 0"
        class="py-6 text-center text-xs text-gray-400"
      >
        {{ mySearch.trim() ? '无匹配歌曲' : '歌单暂无歌曲，请从下方添加' }}
      </div>
    </div>

    <!-- ========== 分割线 ========== -->
    <div class="flex items-center gap-3 border-x border-gray-200 bg-white px-4 py-2">
      <span class="i-add-circle-fill text-lg text-[var(--el-color-primary)]" />
      <span class="text-xs font-medium text-gray-500">添加歌曲</span>
      <el-input
        v-model="poolSearch"
        placeholder="搜索歌曲名，留空显示全部"
        clearable
        class="!w-56"
        size="small"
        @keyup.enter="handlePoolSearch"
        @clear="handlePoolClear"
      >
        <template #prefix>
          <span class="i-ri-search-line text-gray-400" />
        </template>
      </el-input>
      <el-button size="small" type="primary" :loading="poolLoading" @click="handlePoolSearch">
        搜索
      </el-button>
    </div>

    <!-- ========== 下半：可添加歌曲 ========== -->
    <div class="rounded-b-lg border border-t-0 border-gray-200 bg-gray-50/60">
      <el-table
        v-loading="poolLoading"
        :data="poolSongs"
        size="small"
        max-height="220"
        stripe
        :header-cell-style="{ background: 'transparent', fontWeight: 500 }"
      >
        <el-table-column label="" width="52" align="center">
          <template #default="{ row }">
            <el-image
              fit="cover"
              :src="row.coverUrl || songCover"
              class="h-8 w-8 rounded"
              preview-teleported
              :preview-src-list="row.coverUrl ? [row.coverUrl] : []"
            >
              <template #error>
                <img :src="songCover" class="h-8 w-8 rounded object-cover" />
              </template>
            </el-image>
          </template>
        </el-table-column>
        <el-table-column prop="songName" label="歌曲" min-width="140" show-overflow-tooltip />
        <el-table-column prop="artistName" label="歌手" min-width="100" show-overflow-tooltip />
        <el-table-column prop="album" label="专辑" min-width="120" show-overflow-tooltip>
          <template #default="{ row }">
            <span class="text-gray-400">{{ row.album || '-' }}</span>
          </template>
        </el-table-column>
        <el-table-column label="" width="64" align="center" fixed="right">
          <template #default="{ row }">
            <el-button
              type="primary"
              link
              size="small"
              :loading="addingId === row.songId"
              @click="handleAdd(row)"
            >
              添加
            </el-button>
          </template>
        </el-table-column>
      </el-table>
      <div
        v-if="!poolLoading && poolSongs.length === 0"
        class="py-6 text-center text-xs text-gray-400"
      >
        {{ poolSearch.trim() ? '未找到匹配的歌曲' : '暂无可添加的歌曲' }}
      </div>
      <div v-if="poolTotal > poolSize" class="flex justify-center border-t border-gray-100 py-2">
        <el-pagination
          v-model:current-page="poolPage"
          :page-size="poolSize"
          :total="poolTotal"
          layout="prev, pager, next"
          small
          background
          @current-change="handlePoolPageChange"
        />
      </div>
    </div>
  </div>
</template>

<style scoped lang="scss">
:deep(.el-table) {
  --el-table-border-color: transparent;
  --el-table-header-bg-color: transparent;
}
:deep(.el-table__empty-block) {
  min-height: 60px;
}
</style>
