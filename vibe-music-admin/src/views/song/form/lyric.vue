<script setup lang="ts">
import { ref, watch } from "vue";
import { updateSongLyric } from "@/api/system";
import { message } from "@/utils/message";
import UploadIcon from "@iconify-icons/ri/upload-2-line";

const props = defineProps<{
  songId: number;
  visible: boolean;
  lyric: string;
}>();

const emit = defineEmits(["update:visible", "success"]);

const isVisible = ref(props.visible);
const lyricText = ref(props.lyric);
const lyricFileName = ref("");

watch(
  () => props.visible,
  newVal => {
    isVisible.value = newVal;
  }
);

watch(
  () => props.lyric,
  newVal => {
    lyricText.value = newVal;
    lyricFileName.value = "";
  }
);

/** 上传 LRC 文件 */
const handleLrcChange = (file: any) => {
  const raw = file.raw || file;
  if (!raw.name?.endsWith(".lrc")) {
    message("仅支持 .lrc 格式的歌词文件", { type: "warning" });
    return;
  }
  lyricFileName.value = raw.name;
  const reader = new FileReader();
  reader.onload = (e) => {
    lyricText.value = e.target?.result as string;
  };
  reader.readAsText(raw, "UTF-8");
};

/** 移除已选文件 */
const removeLrcFile = () => {
  lyricFileName.value = "";
};

/** 提交歌词 */
const submitForm = async () => {
  if (!lyricText.value || !lyricText.value.trim()) {
    message("歌词内容不能为空", { type: "warning" });
    return;
  }

  try {
    const res = await updateSongLyric(props.songId, lyricText.value);
    if (res.code === 0) {
      message("歌词更新成功", { type: "success" });
      emit("update:visible", false);
      emit("success");
    } else {
      message(res.message || "歌词更新失败", { type: "error" });
    }
  } catch (error) {
    console.error("歌词更新失败:", error);
    message("歌词更新失败，请重试", { type: "error" });
  }
};
</script>

<template>
  <el-dialog
    v-model="isVisible"
    title="修改歌词"
    width="600px"
    @close="emit('update:visible', false)"
  >
    <div class="lyric-editor">
      <!-- 上传 LRC 文件 -->
      <div class="mb-4">
        <el-upload
          :auto-upload="false"
          :limit="1"
          :show-file-list="false"
          accept=".lrc"
          @change="handleLrcChange"
        >
          <el-button :icon="UploadIcon" size="small">
            上传 LRC 文件
          </el-button>
        </el-upload>
        <div v-if="lyricFileName" class="mt-2 flex items-center gap-2 text-sm text-gray-500">
          <span>{{ lyricFileName }}</span>
          <el-button link type="danger" size="small" @click="removeLrcFile">移除</el-button>
        </div>
      </div>

      <!-- 歌词文本框 -->
      <el-input
        v-model="lyricText"
        type="textarea"
        :rows="16"
        placeholder="在此粘贴或编辑 LRC 格式歌词&#10;&#10;示例格式：&#10;[00:00.00] 歌曲名 - 歌手名&#10;[00:12.34] 第一句歌词&#10;[00:18.56] 第二句歌词"
        class="lyric-textarea"
      />
      <div class="mt-2 text-xs text-gray-400">
        支持标准 LRC 格式，每行格式为 [mm:ss.xx] 歌词内容
      </div>
    </div>

    <template #footer>
      <el-button @click="emit('update:visible', false)">取消</el-button>
      <el-button type="primary" @click="submitForm">保存</el-button>
    </template>
  </el-dialog>
</template>

<style scoped lang="scss">
.lyric-editor {
  :deep(.el-textarea__inner) {
    font-family: "Consolas", "Monaco", monospace;
    font-size: 13px;
    line-height: 1.6;
    resize: vertical;
  }
}
</style>
