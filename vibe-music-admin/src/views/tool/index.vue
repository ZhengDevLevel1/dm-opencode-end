<script setup lang="ts">
import { ref, onMounted } from "vue";
import { getMediaTools, getWhisperModels, uploadTool } from "@/api/system";
import { message } from "@/utils/message";

defineOptions({ name: "ToolManagement" });

interface MediaTool {
  name: string;
  version: string;
  status: string;
}

interface WhisperModel {
  name: string;
  spec: string;
  size: string;
  status: string;
}

const mediaTools = ref<MediaTool[]>([]);
const whisperModels = ref<WhisperModel[]>([]);
const toolsLoading = ref(false);
const modelsLoading = ref(false);
const uploading = ref(false);

const fileInputRef = ref<HTMLInputElement | null>(null);
const currentToolName = ref("");

const toolFileList = [
  { name: "yt-dlp", file: "yt-dlp.exe", source: "github.com/yt-dlp/yt-dlp/releases" },
  { name: "ffmpeg", file: "ffmpeg.exe", source: "github.com/BtbN/FFmpeg-Builds/releases" },
  { name: "ffprobe", file: "ffprobe.exe", source: "github.com/BtbN/FFmpeg-Builds/releases" },
  { name: "whisper", file: "whisper-cli.exe + ggml-small.bin", source: "github.com/ggerganov/whisper.cpp/releases" }
];

const toolDescriptions: Record<string, string> = {
  "yt-dlp": "从 YouTube、Bilibili 等平台下载音频/视频，提取元数据",
  "ffmpeg": "音频格式转换、提取音轨，yt-dlp 依赖它完成 mp3 转码",
  "ffprobe": "分析音频文件元信息（时长、码率等），上传时自动检测歌曲时长",
  "whisper": "AI 语音识别引擎，将音频转写为 LRC 歌词，需配合模型文件使用"
};

const getStatusType = (status: string) => {
  if (status === "健康") return "success";
  if (status === "异常" || status === "未安装") return "danger";
  return "info";
};

const loadMediaTools = async () => {
  toolsLoading.value = true;
  try {
    const res = await getMediaTools();
    if (res.code === 0 && res.data) {
      mediaTools.value = res.data as any;
    } else {
      message("获取媒体工具列表失败", { type: "error" });
    }
  } catch {
    message("获取媒体工具列表失败", { type: "error" });
  } finally {
    toolsLoading.value = false;
  }
};

const loadWhisperModels = async () => {
  modelsLoading.value = true;
  try {
    const res = await getWhisperModels();
    if (res.code === 0 && res.data) {
      whisperModels.value = res.data as any;
    } else {
      message("获取模型列表失败", { type: "error" });
    }
  } catch {
    message("获取模型列表失败", { type: "error" });
  } finally {
    modelsLoading.value = false;
  }
};

const handleSelectFile = (tool: MediaTool) => {
  currentToolName.value = tool.name;
  fileInputRef.value?.click();
};

const handleFileChange = async (event: Event) => {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  if (!file) return;

  uploading.value = true;
  try {
    const res = await uploadTool(currentToolName.value, file);
    if (res.code === 0) {
      message(`${currentToolName.value} 安装成功`, { type: "success" });
      loadMediaTools();
    } else {
      message(res.message || "上传失败", { type: "error" });
    }
  } catch {
    message("上传失败", { type: "error" });
  } finally {
    uploading.value = false;
    input.value = "";
  }
};

onMounted(() => {
  loadMediaTools();
  loadWhisperModels();
});
</script>

<template>
  <div class="tool-management">
    <input
      ref="fileInputRef"
      type="file"
      accept=".exe,.bin"
      style="display: none"
      @change="handleFileChange"
    />

    <!-- 媒体工具 -->
    <el-card shadow="never" class="mb-6">
      <template #header>
        <div class="card-header">
          <span class="text-lg font-semibold">媒体工具</span>
          <span class="text-sm text-gray-400 ml-2">（选择本地文件安装到 tools/bin/）</span>
        </div>
      </template>

      <el-table v-loading="toolsLoading" :data="mediaTools" stripe style="width: 100%">
        <el-table-column label="工具" min-width="140">
          <template #default="{ row }">
            <span class="font-semibold text-gray-800">{{ row.name }}</span>
            <el-tag size="small" type="primary" class="ml-2">开源</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="作用说明" min-width="280" show-overflow-tooltip>
          <template #default="{ row }">
            <span class="text-gray-500">{{ toolDescriptions[row.name] || "—" }}</span>
          </template>
        </el-table-column>
        <el-table-column prop="version" label="本地版本" min-width="260" show-overflow-tooltip />
        <el-table-column label="状态" width="120">
          <template #default="{ row }">
            <el-tag :type="getStatusType(row.status) as any" effect="plain" size="small">
              {{ row.status }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="120">
          <template #default="{ row }">
            <el-button
              type="primary"
              plain
              size="small"
              :loading="uploading && currentToolName === row.name"
              @click="handleSelectFile(row)"
            >
              {{ row.status === "未安装" ? "安装" : "更新" }}
            </el-button>
          </template>
        </el-table-column>
      </el-table>
    </el-card>

    <!-- whisper 转写模型 -->
    <el-card shadow="never">
      <template #header>
        <div class="card-header">
          <span class="text-lg font-semibold">whisper 转写模型</span>
          <span class="text-sm text-gray-400 ml-2">（ggml 格式，存放于 tools/ 目录下）</span>
        </div>
      </template>

      <el-table v-loading="modelsLoading" :data="whisperModels" stripe style="width: 100%">
        <el-table-column label="模型" min-width="180">
          <template #default="{ row }">
            <span class="font-semibold text-gray-800">{{ row.name }}</span>
            <el-tag size="small" type="primary" class="ml-2">开源</el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="spec" label="规格" min-width="200" />
        <el-table-column prop="size" label="大小" width="120" />
        <el-table-column label="状态" width="120">
          <template #default="{ row }">
            <el-tag :type="getStatusType(row.status) as any" effect="plain" size="small">
              {{ row.status }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="120" />
      </el-table>
    </el-card>

    <!-- 上传说明 -->
    <el-card shadow="never" class="mt-6 upload-guide">
      <template #header>
        <div class="card-header">
          <span class="text-base font-semibold">上传说明</span>
        </div>
      </template>

      <div class="guide-content">
        <div class="guide-steps">
          <div class="guide-step">
            <div class="step-body">
              <div class="step-title">选择文件</div>
              <div class="step-desc">点击表格中的「安装」或「更新」按钮，在弹出的文件选择器中选择本地的可执行文件（.exe）</div>
            </div>
          </div>
          <div class="guide-step">
            <div class="step-body">
              <div class="step-title">自动安装</div>
              <div class="step-desc">文件将自动上传并保存到服务器 <code>tools/</code> 目录下对应的位置，无需手动操作</div>
            </div>
          </div>
          <div class="guide-step">
            <div class="step-body">
              <div class="step-title">验证状态</div>
              <div class="step-desc">安装完成后页面会自动刷新，状态栏将显示工具的版本号和健康状态</div>
            </div>
          </div>
        </div>

        <el-divider />

        <div class="guide-downloads">
          <div class="downloads-title">官方下载地址与所需文件</div>
          <el-table :data="toolFileList" stripe size="small" class="downloads-table">
            <el-table-column label="工具" width="100">
              <template #default="{ row }">
                <span class="font-semibold">{{ row.name }}</span>
              </template>
            </el-table-column>
            <el-table-column label="作用说明" min-width="200" show-overflow-tooltip>
              <template #default="{ row }">
                <span class="text-gray-500 text-xs">{{ toolDescriptions[row.name] || "—" }}</span>
              </template>
            </el-table-column>
            <el-table-column prop="file" label="所需文件" width="220">
              <template #default="{ row }">
                <code>{{ row.file }}</code>
              </template>
            </el-table-column>
            <el-table-column prop="source" label="下载地址" min-width="280" show-overflow-tooltip />
          </el-table>
        </div>

        <el-alert
          title="注意事项"
          type="warning"
          :closable="false"
          show-icon
          class="mt-4"
        >
          <template #default>
            <ul class="guide-tips">
              <li>仅支持 <strong>Windows x64</strong> 平台的可执行文件（.exe）</li>
              <li>上传前请确保文件完整，损坏的文件将导致工具状态显示「异常」</li>
              <li>ffmpeg 与 ffprobe 通常一同安装，建议下载完整 Build 包后分别上传</li>
              <li>whisper 需要同时上传 <code>whisper-cli.exe</code> 和 <code>ggml-small.bin</code> 模型文件才能正常转写</li>
            </ul>
          </template>
        </el-alert>
      </div>
    </el-card>
  </div>
</template>

<style scoped lang="scss">
.tool-management {
  font-size: 16px;

  .card-header {
    display: flex;
    align-items: center;
  }

  :deep(.el-table) {
    font-size: 15px;
  }

  :deep(.el-card__header) {
    padding: 14px 20px;
  }

  :deep(.el-card__body) {
    padding: 20px;
  }
}

.upload-guide {
  .guide-content {
    font-size: 15px;
    color: #606266;
  }

  .guide-steps {
    display: flex;
    flex-direction: column;
    gap: 20px;
  }

  .guide-step {
    display: flex;
    align-items: flex-start;
    gap: 14px;

    .step-body {
      flex: 1;
      padding-top: 2px;

      .step-title {
        font-weight: 600;
        color: #303133;
        margin-bottom: 4px;
        font-size: 16px;
      }

      .step-desc {
        font-size: 14px;
        color: #909399;
        line-height: 1.6;

        code {
          background: #f5f7fa;
          padding: 2px 6px;
          border-radius: 4px;
          font-size: 13px;
          color: #409eff;
        }
      }
    }
  }

  .guide-downloads {
    .downloads-title {
      font-weight: 600;
      color: #303133;
      margin-bottom: 12px;
      font-size: 16px;
    }

    .downloads-table {
      code {
        background: #f5f7fa;
        padding: 2px 6px;
        border-radius: 4px;
        font-size: 13px;
        color: #e6a23c;
      }
    }
  }

  .guide-tips {
    margin: 0;
    padding-left: 18px;
    line-height: 1.8;

    li {
      font-size: 14px;
    }
  }
}
</style>
