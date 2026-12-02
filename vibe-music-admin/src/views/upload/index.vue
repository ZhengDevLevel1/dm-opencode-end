<script setup lang="ts">
import { ref, reactive, onMounted, onUnmounted } from "vue";
import { importFromUrl, getAllArtists, saveCookies, getImportProgress, uploadSong, getUploadProgress } from "@/api/system";
import { message } from "@/utils/message";
import dayjs from "dayjs";

defineOptions({ name: "UploadCenter" });

const activeTab = ref("local");

// ====== 歌手列表 ======
interface ArtistOption {
  artistId: number;
  artistName: string;
}
const artistList = ref<ArtistOption[]>([]);

const fetchArtists = async () => {
  try {
    const res = await getAllArtists();
    if (res.code === 0 && Array.isArray(res.data)) {
      artistList.value = res.data as ArtistOption[];
    }
  } catch {
    // 静默失败
  }
};

onMounted(() => {
  fetchArtists();
});

// ====== 本地上传表单 ======
const localForm = reactive({
  songName: "",
  artistId: null as number | null,
  album: "",
  style: [] as string[],
  language: "",
  releaseTime: dayjs().format("YYYY-MM-DD"),
  autoLyric: true
});

const audioFile = ref<File | null>(null);
const audioFileName = ref("");
const audioDuration = ref("");
const audioPreviewUrl = ref("");
const coverFile = ref<File | null>(null);
const coverPreviewUrl = ref("");
const lyricFile = ref<File | null>(null);
const lyricFileName = ref("");
const localUploading = ref(false);

// 本地上传进度追踪
const localProgress = ref(0);
const localProgressMsg = ref("");
const localTaskId = ref("");
let localProgressTimer: ReturnType<typeof setInterval> | null = null;

const startLocalProgressPolling = () => {
  localProgress.value = 0;
  localProgressMsg.value = "准备上传...";
  localProgressTimer = setInterval(async () => {
    if (!localTaskId.value) return;
    try {
      const res = await getUploadProgress(localTaskId.value);
      if (res.code === 0) {
        const data = res.data as any;
        if (data.percent >= 0) {
          localProgress.value = data.percent;
          localProgressMsg.value = data.message || "";
        }
        checkLocalUploadDone(data.percent, data.message || "");
      }
    } catch {
      // 静默
    }
  }, 1000);
};

const stopLocalProgressPolling = () => {
  if (localProgressTimer) {
    clearInterval(localProgressTimer);
    localProgressTimer = null;
  }
};

const checkLocalUploadDone = (percent: number, msg: string) => {
  if (percent >= 100) {
    stopLocalProgressPolling();
    localProgress.value = 100;
    localProgressMsg.value = "上传完成";
    message("上传成功！", { type: "success" });
    resetLocalForm();
    localUploading.value = false;
  } else if (percent < 0) {
    stopLocalProgressPolling();
    localProgress.value = -1;
    localProgressMsg.value = msg || "上传失败";
    message(msg || "上传失败", { type: "error" });
    localUploading.value = false;
  }
};

// 曲风选项（与歌曲管理一致）
const styleOptions = [
  "节奏布鲁斯",
  "欧美流行",
  "华语流行",
  "粤语流行",
  "国风流行",
  "韩国流行",
  "日本流行",
  "嘻哈说唱",
  "非洲节拍",
  "原声带",
  "轻音乐",
  "摇滚",
  "朋克",
  "电子",
  "国风",
  "乡村",
  "古典"
];

// 语言选项
const languageOptions = [
  "国语",
  "粤语",
  "英语",
  "日语",
  "韩语",
  "法语",
  "德语",
  "西班牙语",
  "其他"
];

// 音频文件选择
const handleAudioChange = (file: any) => {
  const raw = file.raw || file;
  const ext = raw.name.split(".").pop().toLowerCase();
  if (!["mp3", "flac", "aac", "wav", "ogg", "m4a"].includes(ext)) {
    message("支持 MP3 / FLAC / AAC / WAV / OGG / M4A 格式", { type: "warning" });
    return false;
  }
  audioFile.value = raw;
  audioFileName.value = raw.name;

  // 从文件名自动填充歌名
  if (!localForm.songName) {
    const nameWithoutExt = raw.name.replace(/\.[^/.]+$/, "");
    localForm.songName = nameWithoutExt;
  }

  // 创建音频预览并读取时长
  if (audioPreviewUrl.value) {
    URL.revokeObjectURL(audioPreviewUrl.value);
  }
  audioPreviewUrl.value = URL.createObjectURL(raw);
  audioDuration.value = "";
  return true;
};

const handleAudioReady = (event: Event) => {
  const el = event.target as HTMLAudioElement;
  const seconds = el.duration;
  if (Number.isFinite(seconds)) {
    audioDuration.value = seconds.toFixed(2);
  }
};

// 封面文件选择
const handleCoverChange = (file: any) => {
  const raw = file.raw || file;
  const ext = raw.name.split(".").pop().toLowerCase();
  if (!["jpg", "jpeg", "png", "webp", "gif"].includes(ext)) {
    message("支持 JPG / PNG / WEBP / GIF 格式", { type: "warning" });
    return false;
  }
  coverFile.value = raw;
  if (coverPreviewUrl.value) {
    URL.revokeObjectURL(coverPreviewUrl.value);
  }
  coverPreviewUrl.value = URL.createObjectURL(raw);
  return true;
};

// 歌词文件选择
const handleLyricChange = (file: any) => {
  const raw = file.raw || file;
  const ext = raw.name.split(".").pop().toLowerCase();
  if (ext !== "lrc") {
    message("仅支持 .lrc 格式的歌词文件", { type: "warning" });
    return false;
  }
  lyricFile.value = raw;
  lyricFileName.value = raw.name;
  return true;
};

// 移除音频
const removeAudio = () => {
  audioFile.value = null;
  audioFileName.value = "";
  audioDuration.value = "";
  if (audioPreviewUrl.value) {
    URL.revokeObjectURL(audioPreviewUrl.value);
    audioPreviewUrl.value = "";
  }
};

// 移除封面
const removeCover = () => {
  coverFile.value = null;
  if (coverPreviewUrl.value) {
    URL.revokeObjectURL(coverPreviewUrl.value);
    coverPreviewUrl.value = "";
  }
};

// 移除歌词
const removeLyric = () => {
  lyricFile.value = null;
  lyricFileName.value = "";
};

// 提交本地上传
const handleLocalUpload = async () => {
  if (!audioFile.value) {
    message("请先添加音频文件", { type: "warning" });
    return;
  }
  if (!localForm.songName.trim()) {
    message("请输入歌名", { type: "warning" });
    return;
  }
  if (!localForm.artistId) {
    message("请选择歌手", { type: "warning" });
    return;
  }
  if (!localForm.album.trim()) {
    message("请输入专辑名", { type: "warning" });
    return;
  }

  localUploading.value = true;
  localTaskId.value = "upload-" + Date.now();
  startLocalProgressPolling();

  try {
    const formData = new FormData();
    formData.append("songName", localForm.songName.trim());
    formData.append("artistId", String(localForm.artistId));
    formData.append("album", localForm.album.trim());
    formData.append("style", localForm.style.join(","));
    formData.append("language", localForm.language);
    formData.append("releaseTime", localForm.releaseTime);
    formData.append("audio", audioFile.value);
    if (audioDuration.value) {
      formData.append("duration", audioDuration.value);
    }
    if (coverFile.value) {
      formData.append("cover", coverFile.value);
    }
    if (lyricFile.value) {
      formData.append("lyric", lyricFile.value);
    }
    formData.append("autoLyric", String(localForm.autoLyric));
    formData.append("taskId", localTaskId.value);

    const res = await uploadSong(formData);
    if (res.code !== 0) {
      stopLocalProgressPolling();
      localProgress.value = -1;
      localProgressMsg.value = res.message || "上传失败";
      message(res.message || "上传失败", { type: "error" });
      localUploading.value = false;
    }
  } catch (e: any) {
    stopLocalProgressPolling();
    localProgress.value = -1;
    localProgressMsg.value = e?.message || "上传失败";
    message(e?.message || "上传失败，请重试", { type: "error" });
    localUploading.value = false;
  }
};

// 重置本地上传表单
const resetLocalForm = () => {
  localForm.songName = "";
  localForm.artistId = null;
  localForm.album = "";
  localForm.style = [];
  localForm.language = "";
  localForm.releaseTime = dayjs().format("YYYY-MM-DD");
  localForm.autoLyric = true;
  removeAudio();
  removeCover();
  removeLyric();
  localProgress.value = 0;
  localProgressMsg.value = "";
  localTaskId.value = "";
};

// ====== 链接导入 ======
const importLoading = ref(false);
const importForm = reactive({
  url: "",
  artistId: null as number | null,
  downloadSubtitle: false,
  autoLyric: false
});

// 进度追踪
const importProgress = ref(0);
const importProgressMsg = ref("");
const importTaskId = ref("");
let progressTimer: ReturnType<typeof setInterval> | null = null;

const startProgressPolling = () => {
  importProgress.value = 0;
  importProgressMsg.value = "准备下载...";
  progressTimer = setInterval(async () => {
    if (!importTaskId.value) return;
    try {
      const res = await getImportProgress(importTaskId.value);
      if (res.code === 0) {
        const data = res.data as any;
        if (data.percent >= 0) {
          importProgress.value = data.percent;
          importProgressMsg.value = data.message || "";
        }
        checkImportDone(data.percent, data.message || "");
      }
    } catch {
      // 静默
    }
  }, 1000);
};

const stopProgressPolling = () => {
  if (progressTimer) {
    clearInterval(progressTimer);
    progressTimer = null;
  }
};

onUnmounted(() => {
  stopProgressPolling();
  stopLocalProgressPolling();
  if (audioPreviewUrl.value) URL.revokeObjectURL(audioPreviewUrl.value);
  if (coverPreviewUrl.value) URL.revokeObjectURL(coverPreviewUrl.value);
});

const handleImport = async () => {
  if (!importForm.url.trim()) {
    message("请输入视频/音频链接", { type: "warning" });
    return;
  }

  importTaskId.value = "import-" + Date.now();
  importLoading.value = true;
  importProgress.value = 0;
  importProgressMsg.value = "正在提交...";
  startProgressPolling();

  try {
    const res = await importFromUrl({
      url: importForm.url.trim(),
      artistId: importForm.artistId || undefined,
      downloadSubtitle: importForm.downloadSubtitle,
      autoLyric: importForm.autoLyric,
      taskId: importTaskId.value
    });
    if (res.code !== 0) {
      stopProgressPolling();
      importProgress.value = -1;
      importProgressMsg.value = res.message || "请求失败";
      message(res.message || "请求失败", { type: "error" });
      importLoading.value = false;
      return;
    }
  } catch (e: any) {
    stopProgressPolling();
    importProgress.value = -1;
    importProgressMsg.value = e?.message || "请求失败";
    message(e?.message || "请求失败，请检查链接或网络", { type: "error" });
    importLoading.value = false;
  }
};

const checkImportDone = (percent: number, msg: string) => {
  if (percent >= 100) {
    stopProgressPolling();
    importProgress.value = 100;
    importProgressMsg.value = "导入完成";
    message("导入成功！", { type: "success" });
    importForm.url = "";
    importForm.artistId = null;
    importLoading.value = false;
  } else if (percent < 0) {
    stopProgressPolling();
    importProgress.value = -1;
    importProgressMsg.value = msg || "导入失败";
    message(msg || "导入失败", { type: "error" });
    importLoading.value = false;
  }
};

// Cookies
const cookiesContent = ref("");
const cookiesSaving = ref(false);

const handleSaveCookies = async () => {
  if (!cookiesContent.value.trim()) {
    message("请粘贴 cookies 内容", { type: "warning" });
    return;
  }
  cookiesSaving.value = true;
  try {
    const res = await saveCookies(cookiesContent.value);
    if (res.code === 0) {
      message("cookies 保存成功", { type: "success" });
    } else {
      message(res.message || "保存失败", { type: "error" });
    }
  } catch (e: any) {
    message(e?.message || "保存失败", { type: "error" });
  } finally {
    cookiesSaving.value = false;
  }
};
</script>

<template>
  <div class="upload-center">
    <div class="top-nav">STUDIO <span>·</span> 上传中心</div>
    <h1 class="page-title">上传中心</h1>

    <!-- Tabs -->
    <div class="tabs">
      <div
        class="tab-item"
        :class="{ active: activeTab === 'local' }"
        @click="activeTab = 'local'"
      >
        本地上传
      </div>
      <div
        class="tab-item"
        :class="{ active: activeTab === 'link' }"
        @click="activeTab = 'link'"
      >
        链接导入
      </div>
    </div>

    <!-- 内容卡片 -->
    <div class="content-card">

      <!-- Tab: 本地上传 -->
      <div v-show="activeTab === 'local'">
        <!-- 音频文件 -->
        <div class="form-group">
          <div class="form-label">音频文件</div>
          <div class="form-control">
            <div v-if="!audioFile">
              <el-upload
                drag
                action="#"
                :auto-upload="false"
                :limit="1"
                accept=".mp3,.flac,.aac,.wav,.ogg,.m4a"
                :before-upload="handleAudioChange"
                :on-change="handleAudioChange"
              >
                <el-icon class="el-icon--upload"><i class="ri-upload-cloud-2-line" /></el-icon>
                <div class="el-upload__text">
                  拖拽音频文件到此处，或<em>点击上传</em>
                </div>
                <template #tip>
                  <div class="el-upload__tip">支持 MP3 / FLAC / AAC / WAV / OGG / M4A 格式</div>
                </template>
              </el-upload>
            </div>
            <div v-else class="file-preview">
              <div class="file-info">
                <i class="ri-music-2-line file-icon" />
                <span class="file-name">{{ audioFileName }}</span>
                <span v-if="audioDuration" class="file-duration">{{ audioDuration }}s</span>
                <i class="ri-close-line file-remove" @click="removeAudio" />
              </div>
              <audio
                v-if="audioPreviewUrl"
                :src="audioPreviewUrl"
                controls
                class="audio-player"
                @loadedmetadata="handleAudioReady"
              />
            </div>
          </div>
        </div>

        <!-- 上传进度条 -->
        <div v-if="localUploading || localProgress >= 100 || localProgress < 0" class="form-group">
          <div class="form-label"></div>
          <div class="form-control">
            <div class="local-progress-section">
              <div class="progress-bar-wrapper">
                <div
                  class="progress-bar"
                  :class="{
                    'progress-bar--active': localUploading && localProgress >= 0 && localProgress < 100,
                    'progress-bar--success': localProgress >= 100,
                    'progress-bar--error': localProgress < 0
                  }"
                  :style="{ width: localProgress < 0 ? '100%' : localProgress + '%' }"
                ></div>
              </div>
              <div class="progress-info">
                <span class="progress-percent" v-if="localProgress >= 0">{{ localProgress }}%</span>
                <span class="progress-percent progress-percent--error" v-else>!</span>
                <span class="progress-msg">{{ localProgressMsg }}</span>
              </div>
            </div>
          </div>
        </div>

        <!-- 歌名 -->
        <div class="form-group">
          <div class="form-label">歌名</div>
          <div class="form-control">
            <input
              v-model="localForm.songName"
              type="text"
              class="form-input"
              placeholder="请输入歌名（上传音频后可自动填充）"
            />
          </div>
        </div>

        <!-- 歌手 -->
        <div class="form-group">
          <div class="form-label">歌手</div>
          <div class="form-control">
            <select v-model="localForm.artistId" class="form-input">
              <option :value="null">请选择歌手</option>
              <option
                v-for="artist in artistList"
                :key="artist.artistId"
                :value="artist.artistId"
              >
                {{ artist.artistName }}
              </option>
            </select>
          </div>
        </div>

        <!-- 专辑 -->
        <div class="form-group">
          <div class="form-label">专辑</div>
          <div class="form-control">
            <input
              v-model="localForm.album"
              type="text"
              class="form-input"
              placeholder="请输入专辑名"
            />
          </div>
        </div>

        <!-- 曲风 -->
        <div class="form-group">
          <div class="form-label">曲风</div>
          <div class="form-control">
            <el-select
              v-model="localForm.style"
              placeholder="请选择曲风（可多选）"
              class="w-full"
              clearable
              multiple
            >
              <el-option
                v-for="(item, index) in styleOptions"
                :key="index"
                :label="item"
                :value="item"
              />
            </el-select>
          </div>
        </div>

        <!-- 发行日期 -->
        <div class="form-group">
          <div class="form-label">发行日期</div>
          <div class="form-control">
            <input
              v-model="localForm.releaseTime"
              type="date"
              class="form-input"
            />
          </div>
        </div>

        <!-- 语言 -->
        <div class="form-group">
          <div class="form-label">语言</div>
          <div class="form-control">
            <select v-model="localForm.language" class="form-input">
              <option value="">请选择语言</option>
              <option
                v-for="(item, index) in languageOptions"
                :key="index"
                :value="item"
              >
                {{ item }}
              </option>
            </select>
          </div>
        </div>

        <!-- 封面图片 -->
        <div class="form-group">
          <div class="form-label">封面图片</div>
          <div class="form-control">
            <div v-if="!coverFile">
              <el-upload
                action="#"
                :auto-upload="false"
                :limit="1"
                accept=".jpg,.jpeg,.png,.webp,.gif"
                :before-upload="handleCoverChange"
                :on-change="handleCoverChange"
                class="cover-upload"
              >
                <button class="btn btn-secondary" type="button">选择封面（可选，提升列表观感）</button>
              </el-upload>
            </div>
            <div v-else class="file-preview">
              <div class="cover-preview-row">
                <img :src="coverPreviewUrl" class="cover-thumb" />
                <span class="file-name">{{ coverFile.name }}</span>
                <i class="ri-close-line file-remove" @click="removeCover" />
              </div>
            </div>
          </div>
        </div>

        <!-- 歌词文件 -->
        <div class="form-group">
          <div class="form-label">歌词文件</div>
          <div class="form-control">
            <div v-if="!lyricFile">
              <el-upload
                action="#"
                :auto-upload="false"
                :limit="1"
                accept=".lrc"
                :before-upload="handleLyricChange"
                :on-change="handleLyricChange"
                class="lyric-upload"
              >
                <button class="btn btn-secondary" type="button">选择歌词（可选，LRC 带时间轴）</button>
              </el-upload>
            </div>
            <div v-else class="file-preview">
              <div class="file-info">
                <i class="ri-file-text-line file-icon" />
                <span class="file-name">{{ lyricFileName }}</span>
                <i class="ri-close-line file-remove" @click="removeLyric" />
              </div>
            </div>
          </div>
        </div>

        <!-- 自动获取歌词 -->
        <div class="form-group">
          <div class="form-label"></div>
          <div class="form-control">
            <label class="checkbox-item">
              <input v-model="localForm.autoLyric" type="checkbox" class="real-checkbox" />
              <span class="custom-checkbox" :class="{ checked: localForm.autoLyric }"></span>
              自动获取歌词（在线匹配优先，无命中时本地 AI 转写）
            </label>
          </div>
        </div>

        <!-- 提交按钮 -->
        <div class="form-group">
          <div class="form-label"></div>
          <div class="form-control">
            <button
              class="btn btn-primary"
              type="button"
              :disabled="localUploading"
              @click="handleLocalUpload"
            >
              {{ localUploading ? '上传中...' : '提交' }}
            </button>
          </div>
        </div>
      </div>

      <!-- Tab: 链接导入 -->
      <div v-show="activeTab === 'link'">
        <div class="form-group">
          <div class="form-label">来源链接</div>
          <div class="form-control">
            <input
              v-model="importForm.url"
              type="text"
              class="form-input form-input--focus"
              placeholder="支持 B 站 / YouTube 视频链接"
            />
          </div>
        </div>

        <div class="form-group">
          <div class="form-label">歌手名</div>
          <div class="form-control">
            <select v-model="importForm.artistId" class="form-input">
              <option :value="null">请选择歌手（留空则自动识别）</option>
              <option
                v-for="artist in artistList"
                :key="artist.artistId"
                :value="artist.artistId"
              >
                {{ artist.artistName }}
              </option>
            </select>
          </div>
        </div>

        <div class="form-group">
          <div class="form-label">选项</div>
          <div class="form-control">
            <div class="checkbox-group">
              <label class="checkbox-item">
                <input v-model="importForm.downloadSubtitle" type="checkbox" class="real-checkbox" />
                <span class="custom-checkbox" :class="{ checked: importForm.downloadSubtitle }"></span>
                尝试下载字幕
              </label>
              <label class="checkbox-item">
                <input v-model="importForm.autoLyric" type="checkbox" class="real-checkbox" />
                <span class="custom-checkbox" :class="{ checked: importForm.autoLyric }"></span>
                自动获取歌词（在线匹配优先，无命中时本地 AI 转写）
              </label>
            </div>
          </div>
        </div>

        <div class="form-group">
          <div class="form-label"></div>
          <div class="form-control">
            <button
              class="btn btn-secondary"
              type="button"
              :disabled="importLoading"
              @click="handleImport"
            >
              {{ importLoading ? '导入中...' : '开始导入' }}
            </button>
          </div>
        </div>

        <!-- 下载进度条 -->
        <div v-if="importLoading || importProgress >= 100 || importProgress < 0" class="progress-section">
          <div class="progress-bar-wrapper">
            <div
              class="progress-bar"
              :class="{
                'progress-bar--active': importLoading && importProgress >= 0 && importProgress < 100,
                'progress-bar--success': importProgress >= 100,
                'progress-bar--error': importProgress < 0
              }"
              :style="{ width: importProgress < 0 ? '100%' : importProgress + '%' }"
            ></div>
          </div>
          <div class="progress-info">
            <span class="progress-percent" v-if="importProgress >= 0">{{ importProgress }}%</span>
            <span class="progress-percent progress-percent--error" v-else>!</span>
            <span class="progress-msg">{{ importProgressMsg }}</span>
          </div>
        </div>

        <div class="form-divider"></div>

        <div class="form-group">
          <div class="form-label">Cookies</div>
          <div class="form-control">
            <textarea
              v-model="cookiesContent"
              class="form-input cookies-textarea"
              placeholder="粘贴 cookies 内容（支持 JSON 和 Netscape 格式）"
              rows="5"
            ></textarea>
            <div class="cookies-actions">
              <button
                class="btn btn-secondary"
                type="button"
                :disabled="cookiesSaving"
                @click="handleSaveCookies"
              >
                {{ cookiesSaving ? '保存中...' : '保存 Cookies' }}
              </button>
              <span class="cookies-hint">B 站等网站需要登录 cookies 才能下载，自动下载失败时请先保存</span>
            </div>
            <div class="cookies-help">
              获取方法：浏览器安装「Get cookies.txt LOCALLY」扩展 → 访问 bilibili.com → 导出 Netscape 格式 → 复制全部内容粘贴到上方
            </div>
          </div>
        </div>
      </div>

    </div>
  </div>
</template>

<style scoped lang="scss">
.upload-center {
  width: 100%;

  .top-nav {
    font-size: 14px;
    color: #999;
    margin-bottom: 10px;
    display: flex;
    align-items: center;
    gap: 10px;

    span {
      font-weight: bold;
      color: #333;
    }
  }

  .page-title {
    font-size: 32px;
    margin: 0 0 20px 0;
    font-weight: bold;
    color: #333;
  }

  .tabs {
    display: flex;
    border-bottom: 2px solid #e5e5e5;
    margin-bottom: 30px;
  }

  .tab-item {
    padding: 10px 20px;
    cursor: pointer;
    font-size: 16px;
    color: #999;
    position: relative;
    transition: color 0.3s;

    &:hover {
      color: #409eff;
    }

    &.active {
      color: #409eff;
      font-weight: 500;

      &::after {
        content: "";
        position: absolute;
        bottom: -2px;
        left: 0;
        width: 100%;
        height: 2px;
        background-color: #409eff;
      }
    }
  }

  .content-card {
    background: #fff;
    padding: 30px 40px;
    border-radius: 4px;
    box-shadow: 0 2px 10px rgba(0, 0, 0, 0.03);
    min-height: 400px;
  }

  .form-group {
    display: flex;
    align-items: flex-start;
    margin-bottom: 25px;
  }

  .form-label {
    width: 100px;
    text-align: right;
    margin-right: 20px;
    font-size: 14px;
    color: #666;
    flex-shrink: 0;
    padding-top: 10px;
  }

  .form-control {
    flex-grow: 1;
    max-width: 600px;
  }

  .form-input {
    width: 100%;
    padding: 10px 15px;
    border: 1px solid #e0e0e0;
    border-radius: 6px;
    font-size: 14px;
    box-sizing: border-box;
    outline: none;
    transition: border-color 0.3s;

    &:focus {
      border-color: #409eff;
    }

    &::placeholder {
      color: #ccc;
      font-size: 13px;
    }
  }

  .form-input--focus {
    border-color: #409eff;
  }

  .btn {
    display: inline-block;
    padding: 10px 20px;
    border: none;
    border-radius: 6px;
    cursor: pointer;
    font-size: 14px;
    transition: opacity 0.2s;

    &:hover {
      opacity: 0.9;
    }

    &:disabled {
      opacity: 0.5;
      cursor: not-allowed;
    }
  }

  .btn-primary {
    background-color: #409eff;
    color: white;
    font-weight: 500;
  }

  .btn-secondary {
    background-color: #ecf5ff;
    color: #409eff;
    border: 1px solid #d9ecff;
  }

  /* 文件预览 */
  .file-preview {
    border: 1px solid #e0e0e0;
    border-radius: 6px;
    padding: 12px 16px;
  }

  .file-info {
    display: flex;
    align-items: center;
    gap: 8px;
  }

  .file-icon {
    font-size: 20px;
    color: #409eff;
  }

  .file-name {
    font-size: 14px;
    color: #333;
    flex: 1;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .file-duration {
    font-size: 12px;
    color: #999;
    background: #f5f5f5;
    padding: 2px 8px;
    border-radius: 4px;
  }

  .file-remove {
    font-size: 18px;
    color: #999;
    cursor: pointer;
    flex-shrink: 0;

    &:hover {
      color: #f56c6c;
    }
  }

  .audio-player {
    width: 100%;
    margin-top: 10px;
    height: 36px;
  }

  .cover-preview-row {
    display: flex;
    align-items: center;
    gap: 12px;
  }

  .cover-thumb {
    width: 60px;
    height: 60px;
    border-radius: 4px;
    object-fit: cover;
  }

  .checkbox-group {
    display: flex;
    gap: 20px;
    padding-top: 10px;
  }

  .checkbox-item {
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 14px;
    color: #666;
    cursor: pointer;
  }

  .custom-checkbox {
    width: 16px;
    height: 16px;
    border: 2px solid #409eff;
    border-radius: 3px;
    display: inline-block;
    position: relative;
    flex-shrink: 0;
    transition: background-color 0.2s;

    &.checked {
      background-color: #409eff;

      &::after {
        content: "";
        position: absolute;
        left: 4px;
        top: 1px;
        width: 5px;
        height: 9px;
        border: solid white;
        border-width: 0 2px 2px 0;
        transform: rotate(45deg);
      }
    }
  }

  .real-checkbox {
    display: none;
  }

  .progress-section {
    margin: 16px 0 24px 100px;
    max-width: 600px;
  }

  .local-progress-section {
    margin: 12px 0 0 0;
    max-width: 600px;
  }

  .progress-bar-wrapper {
    width: 100%;
    height: 8px;
    background: #f0f0f0;
    border-radius: 4px;
    overflow: hidden;
  }

  .progress-bar {
    height: 100%;
    border-radius: 4px;
    transition: width 0.3s ease;
    background: #409eff;

    &--active {
      background: linear-gradient(90deg, #409eff, #66b1ff);
      animation: progress-pulse 1.5s ease-in-out infinite;
    }

    &--success {
      background: #67c23a;
      animation: none;
    }

    &--error {
      background: #f56c6c;
      animation: none;
    }
  }

  @keyframes progress-pulse {
    0%, 100% { opacity: 1; }
    50% { opacity: 0.7; }
  }

  .progress-info {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-top: 6px;
  }

  .progress-percent {
    font-size: 13px;
    font-weight: 600;
    color: #409eff;
    min-width: 36px;

    &--error {
      color: #f56c6c;
    }
  }

  .progress-msg {
    font-size: 12px;
    color: #999;
  }

  .form-divider {
    border-top: 1px solid #eee;
    margin: 20px 0;
  }

  .cookies-textarea {
    width: 100%;
    min-height: 100px;
    resize: vertical;
    font-family: monospace;
    font-size: 12px;
    line-height: 1.5;
  }

  .cookies-actions {
    display: flex;
    align-items: center;
    gap: 12px;
    margin-top: 10px;
  }

  .cookies-hint {
    font-size: 13px;
    color: #999;
  }

  .cookies-help {
    font-size: 12px;
    color: #bbb;
    margin-top: 8px;
    line-height: 1.6;
  }

  .empty-state {
    text-align: center;
    padding: 80px 0;
    color: #999;

    .empty-icon {
      font-size: 60px;
      margin-bottom: 16px;
      display: block;
    }

    p {
      font-size: 15px;
      margin: 0;
    }
  }

  :deep(.el-upload-dragger) {
    border-radius: 6px;
    border-color: #e0e0e0;
    padding: 30px 0;

    &:hover {
      border-color: #409eff;
    }
  }

  :deep(.el-upload__tip) {
    font-size: 12px;
    color: #999;
    margin-top: 8px;
  }

  :deep(.el-upload em) {
    color: #409eff;
    font-style: normal;
  }

  :deep(.el-select) {
    width: 100%;
  }
}
</style>
