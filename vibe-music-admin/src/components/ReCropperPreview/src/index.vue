<script setup lang="tsx">
import { ref } from "vue";
import { ElUpload } from "element-plus";
import ReCropper from "@/components/ReCropper";
import { formatBytes } from "@pureadmin/utils";
import { message } from "@/utils/message";
import songCover from "@/assets/song.jpg";

defineOptions({
  name: "ReCropperPreview"
});

defineProps({
  imgSrc: String
});

const emit = defineEmits(["cropper"]);

const infos = ref();
const popoverRef = ref();
const refCropper = ref();
const showPopover = ref(false);
const usedDefault = ref(false);
const cropperImg = ref<string>("");
const overrideSrc = ref("");
const cropperKey = ref(0);

function onCropper({ base64, blob, info }) {
  infos.value = info;
  cropperImg.value = base64;
  emit("cropper", { base64, blob, info });
}

function onReadied(cropper) {
  if (!cropper) {
    if (!usedDefault.value) {
      usedDefault.value = true;
      overrideSrc.value = songCover;
      cropperKey.value++;
      message("原图加载失败，已使用默认图片", { type: "warning" });
    }
    return;
  }
  showPopover.value = true;
}

function handleUploadReplace(file: any) {
  const raw = file.raw || file;
  const reader = new FileReader();
  reader.onload = e => {
    overrideSrc.value = e.target?.result as string;
    usedDefault.value = false;
    showPopover.value = false;
    cropperKey.value++;
  };
  reader.readAsDataURL(raw);
  return false;
}

function hidePopover() {
  popoverRef.value.hide();
}

defineExpose({ hidePopover });
</script>

<template>
  <div v-loading="!showPopover" element-loading-background="transparent">
    <div v-if="usedDefault && !showPopover" class="text-center py-2">
      <p class="text-orange-400 text-xs mb-1">原图加载失败，已使用默认图片</p>
      <ElUpload
        accept="image/*"
        :show-file-list="false"
        :before-upload="handleUploadReplace"
      >
        <button class="btn-upload-replace" type="button">更换图片</button>
      </ElUpload>
    </div>
    <el-popover
      ref="popoverRef"
      :visible="showPopover"
      placement="right"
      width="18vw"
    >
      <template #reference>
        <div class="w-[18vw]">
          <ReCropper
            :key="cropperKey"
            ref="refCropper"
            :src="overrideSrc || imgSrc"
            circled
            @cropper="onCropper"
            @readied="onReadied"
          />
          <p v-show="showPopover" class="mt-1 text-center">
            温馨提示：右键上方裁剪区可开启功能菜单
          </p>
        </div>
      </template>
      <div class="flex flex-wrap justify-center items-center text-center">
        <el-image
          v-if="cropperImg"
          :src="cropperImg"
          :preview-src-list="Array.of(cropperImg)"
          fit="cover"
        />
        <div v-if="infos" class="mt-1">
          <p>
            图像大小：{{ parseInt(infos.width) }} ×
            {{ parseInt(infos.height) }}像素
          </p>
          <p>
            文件大小：{{ formatBytes(infos.size) }}（{{ infos.size }} 字节）
          </p>
        </div>
      </div>
    </el-popover>
  </div>
</template>

<style scoped>
.btn-upload-replace {
  background: #ecf5ff;
  color: #409eff;
  border: 1px solid #d9ecff;
  padding: 6px 16px;
  border-radius: 6px;
  cursor: pointer;
  font-size: 13px;
}
.btn-upload-replace:hover {
  background: #409eff;
  color: #fff;
}
</style>
