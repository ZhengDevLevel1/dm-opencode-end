import { useEffect, useRef, useState, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { useReducedMotion } from "framer-motion";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { useShallow } from "zustand/react/shallow";
import {
  Check,
  Download,
  EyeOff,
  Image as ImageIcon,
  KeyRound,
  LogIn,
  LogOut,
  Monitor,
  Moon,
  Palette,
  RotateCcw,
  SlidersHorizontal,
  Sun,
  Type,
  Upload,
  type LucideIcon,
} from "lucide-react";
import {
  DEFAULT_BACKGROUND_BLUR,
  DEFAULT_BACKGROUND_OPACITY,
  DEFAULT_COMPONENT_OPACITY,
  DEFAULT_FONT_SIZE,
  MAX_FONT_SIZE,
  MIN_FONT_SIZE,
  useThemeStore,
  type AccentId,
  type BackgroundId,
  type DensityId,
  type FontFamilyId,
  type PaletteId,
  type RadiusId,
  type SidebarStyleId,
  type ThemeMode,
} from "@/stores/theme";
import { useAuthStore } from "@/stores/auth";
import { useUiStore, type NavLayout } from "@/stores/ui";
import { appearanceService, authService } from "@/lib/services";
import { queryKeys } from "@/lib/query-keys";
import { roleLabelOf } from "@/lib/permissions";
import { useAuthBackgroundQuery } from "@/hooks/queries";
import { ApiError, getErrorMessage } from "@/lib/api-client";
import { ERROR_CODES } from "@/lib/error-codes";
import { resolveImageUrl } from "@/lib/image";
import {
  AUTH_AMBIENT_BACKGROUND,
  AUTH_GRADIENT_BACKGROUND,
} from "@/lib/auth-background";
import { runWithThemeTransition } from "@/lib/theme-transition";
import { themeAccents as accents, themePalettes as palettes } from "@/lib/theme-options";
import { toast } from "@/stores/toast";
import { cn } from "@/lib/cn";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useBloomTransition } from "@/components/domain/bloom-transition";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RangeSlider } from "@/components/ui/range-slider";
import { Switch } from "@/components/ui/switch";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { ImageUpload } from "@/components/domain/image-upload";
import { AuthThemeScope } from "@/components/domain/auth-theme-scope";
import { DynamicSceneBackground } from "@/components/domain/dynamic-scene-background";
import { EmailCodeField } from "@/components/domain/email-code-field";

const modes: Array<{ value: ThemeMode; label: string; icon: LucideIcon }> = [
  { value: "light", label: "浅色", icon: Sun },
  { value: "dark", label: "深色", icon: Moon },
  { value: "system", label: "跟随系统", icon: Monitor },
];

const fontFamilies: Array<{
  value: FontFamilyId;
  label: string;
  description: string;
}> = [
  { value: "default", label: "默认雅致", description: "正文黑体、标题宋体，保留花屿原有气质。" },
  { value: "serif", label: "宋韵书卷", description: "宋体衬线，带一点花艺手账的雅致。" },
  { value: "rounded", label: "柔和圆体", description: "笔画圆润，轻松亲切，适合节日氛围。" },
  { value: "kai", label: "手写楷体", description: "楷体手写感，适合展示型页面与短文案。" },
];

const radii: Array<{ value: RadiusId; label: string }> = [
  { value: "compact", label: "紧凑" },
  { value: "default", label: "默认" },
  { value: "comfortable", label: "舒展" },
  { value: "round", label: "圆润" },
];

const densities: Array<{ value: DensityId; label: string; hint: string }> = [
  { value: "compact", label: "紧凑", hint: "更多信息，更少留白" },
  { value: "comfortable", label: "舒适", hint: "默认间距与行高" },
];

const sidebars: Array<{ value: SidebarStyleId; label: string; hint: string }> = [
  { value: "follow", label: "随主题", hint: "与画布同色系" },
  { value: "panel", label: "面板色", hint: "与卡片同色" },
  { value: "accent", label: "强调色", hint: "强调色的侧栏" },
];

const navLayouts: Array<{ value: NavLayout; label: string; hint: string }> = [
  { value: "sidebar", label: "左侧菜单", hint: "商城、履约与管理后台统一使用左侧菜单" },
  { value: "top", label: "顶部菜单", hint: "商城、履约与管理后台统一使用顶部菜单" },
];

const backgrounds: Array<{ value: BackgroundId; label: string }> = [
  { value: "solid", label: "纯色" },
  { value: "gradient", label: "渐变光晕" },
  { value: "animated", label: "动态场景" },
  { value: "image", label: "自定义图片" },
];

const passwordSchema = z
  .object({
    oldPassword: z.string().optional(),
    emailCode: z.string().optional(),
    newPassword: z.string().min(6, "新密码至少 6 位").max(32, "新密码最多 32 位"),
    confirmPassword: z.string().min(1, "请再次输入新密码"),
  })
  .refine((values) => values.newPassword === values.confirmPassword, {
    path: ["confirmPassword"],
    message: "两次输入的新密码不一致",
  });

type PasswordValues = z.infer<typeof passwordSchema>;
type PasswordMode = "password" | "email";

export function SettingsPage() {
  // 仅订阅页面渲染需要的字段；字号、缩放、遮罩、模糊由各自小组件独立订阅，
  // 拖拽滑动条时不会重渲染整个设置页，保证跟手不卡顿。
  const theme = useThemeStore(
    useShallow((state) => ({
      mode: state.mode,
      palette: state.palette,
      accent: state.accent,
      customAccent: state.customAccent,
      fontFamily: state.fontFamily,
      radius: state.radius,
      density: state.density,
      sidebarStyle: state.sidebarStyle,
      reduceMotion: state.reduceMotion,
      highContrast: state.highContrast,
      background: state.background,
      backgroundImage: state.backgroundImage,
      set: state.set,
      reset: state.reset,
      exportTheme: state.exportTheme,
      importTheme: state.importTheme,
    })),
  );
  const isAdmin = useAuthStore((state) => state.user?.role === "ADMIN");
  const topbarVisible = useUiStore((state) => state.topbarVisible);
  const setTopbarVisible = useUiStore((state) => state.setTopbarVisible);
  const navLayout = useUiStore((state) => state.navLayout);
  const setNavLayout = useUiStore((state) => state.setNavLayout);
  const hideBackToTop = useUiStore((state) => state.hideBackToTop);
  const setHideBackToTop = useUiStore((state) => state.setHideBackToTop);
  const hideMascot = useUiStore((state) => state.hideMascot);
  const setHideMascot = useUiStore((state) => state.setHideMascot);
  const fileRef = useRef<HTMLInputElement>(null);
  const [tab, setTab] = useState("appearance");
  const [resetOpen, setResetOpen] = useState(false);
  const [hexDraft, setHexDraft] = useState(theme.customAccent);

  useEffect(() => {
    setHexDraft(theme.customAccent);
  }, [theme.customAccent]);

  const handleHexChange = (value: string) => {
    setHexDraft(value);
    if (/^#[0-9a-fA-F]{6}$/.test(value)) {
      theme.set({ accent: "custom", customAccent: value });
    }
  };

  const handleModeChange = (mode: ThemeMode) => {
    if (theme.mode === mode) return;
    runWithThemeTransition(() => theme.set({ mode }));
  };

  const handlePaletteChange = (palette: PaletteId) => {
    if (theme.palette === palette) return;
    runWithThemeTransition(() => theme.set({ palette }));
  };

  const handleExport = () => {
    const blob = new Blob([theme.exportTheme()], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "flower-theme.json";
    anchor.click();
    URL.revokeObjectURL(url);
    toast.success("主题已导出", "可以随时导入恢复。");
  };

  const handleImport = async (file: File) => {
    const text = await file.text().catch(() => "");
    if (theme.importTheme(text)) toast.success("主题已导入");
    else toast.error("导入失败", "文件不是有效的主题 JSON。");
    if (fileRef.current) fileRef.current.value = "";
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">设置</h1>
        <p className="mt-1 text-xs text-muted-foreground">
          个人外观偏好会同步到当前账号；登录页外观由管理员单独配置。
        </p>
      </div>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          <TabsTrigger value="appearance">
            <span className="inline-flex items-center gap-1.5">
              <Palette className="h-3.5 w-3.5" />
              外观风格
            </span>
          </TabsTrigger>
          {isAdmin ? (
            <TabsTrigger value="auth-appearance">
              <span className="inline-flex items-center gap-1.5">
                <LogIn className="h-3.5 w-3.5" />
                登录页外观风格
              </span>
            </TabsTrigger>
          ) : null}
          <TabsTrigger value="account">
            <span className="inline-flex items-center gap-1.5">
              <KeyRound className="h-3.5 w-3.5" />
              账户安全
            </span>
          </TabsTrigger>
        </TabsList>

        <TabsContent value="appearance" className="mt-4">
          <p className="mb-4 rounded-lg border border-border/70 bg-muted/40 px-3 py-2 text-[11px] leading-relaxed text-muted-foreground">
            登录后外观偏好会保存到当前账号，换设备自动恢复；未登录时仅保存在本机浏览器。
          </p>
          <div className="grid gap-5 xl:grid-cols-[1fr_300px]">
            <div className="space-y-5">
              <section className="ui-card p-5">
                <SectionTitle
                  icon={Sun}
                  title="显示模式"
                  description="选择界面明暗，或跟随操作系统。"
                />
                <div className="mt-4 grid grid-cols-3 gap-2">
                  {modes.map((mode) => {
                    const Icon = mode.icon;
                    const active = theme.mode === mode.value;
                    return (
                      <button
                        key={mode.value}
                        type="button"
                        aria-pressed={active}
                        onClick={() => handleModeChange(mode.value)}
                        className={cn(
                          "flex flex-col items-center gap-2 rounded-xl border px-2 py-4 text-xs font-medium transition-colors",
                          active
                            ? "border-primary/40 bg-primary/[0.06] text-primary"
                            : "border-border text-muted-foreground hover:bg-muted/50",
                        )}
                      >
                        <Icon className="h-5 w-5" />
                        {mode.label}
                      </button>
                    );
                  })}
                </div>
              </section>

              <section className="ui-card p-5">
                <SectionTitle
                  icon={Palette}
                  title="强调色"
                  description="用于按钮、链接与选中状态。"
                />
                <div className="mt-4 flex flex-wrap gap-2">
                  {accents.map((accent) => {
                    const active = theme.accent === accent.value;
                    return (
                      <button
                        key={accent.value}
                        type="button"
                        aria-pressed={active}
                        onClick={() => theme.set({ accent: accent.value })}
                        className={cn(
                          "flex h-9 items-center gap-1.5 rounded-full border px-3 text-xs transition-colors",
                          active
                            ? "border-primary/40 bg-primary/[0.06]"
                            : "border-border hover:bg-muted/40",
                        )}
                      >
                        <span
                          className="h-3.5 w-3.5 rounded-full"
                          style={{ background: accent.color }}
                        />
                        {accent.label}
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    aria-pressed={theme.accent === "custom"}
                    onClick={() => theme.set({ accent: "custom" })}
                    className={cn(
                      "flex h-9 items-center gap-1.5 rounded-full border px-3 text-xs transition-colors",
                      theme.accent === "custom"
                        ? "border-primary/40 bg-primary/[0.06]"
                        : "border-border hover:bg-muted/40",
                    )}
                  >
                    <span
                      className="h-3.5 w-3.5 rounded-full ring-1 ring-border"
                      style={{ background: theme.customAccent }}
                    />
                    自定义
                  </button>
                </div>
                <div className="mt-4 flex flex-wrap items-end gap-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="custom-accent">自定义颜色</Label>
                    <div className="flex items-center gap-2">
                      <input
                        id="custom-accent"
                        type="color"
                        value={theme.customAccent}
                        onChange={(event) => handleHexChange(event.target.value)}
                        className="h-9 w-12 cursor-pointer rounded-md border border-border bg-card p-1"
                      />
                      <Input
                        value={hexDraft}
                        onChange={(event) => handleHexChange(event.target.value.trim())}
                        onBlur={() => {
                          if (!/^#[0-9a-fA-F]{6}$/.test(hexDraft)) setHexDraft(theme.customAccent);
                        }}
                        className="w-32 font-mono-ui"
                        aria-label="自定义强调色十六进制值"
                      />
                    </div>
                  </div>
                  <p className="text-[11px] text-muted-foreground">
                    输入 6 位十六进制颜色后立即生效。
                  </p>
                </div>
              </section>

              <section className="ui-card p-5">
                <SectionTitle
                  icon={Palette}
                  title="表面配色"
                  description="切换整体色彩气质。深色模式会使用对应暗色版本。"
                />
                <div className="mt-4 grid gap-2 sm:grid-cols-2">
                  {palettes.map((palette) => {
                    const active = theme.palette === palette.value;
                    return (
                      <button
                        key={palette.value}
                        type="button"
                        aria-pressed={active}
                        onClick={() => handlePaletteChange(palette.value)}
                        className={cn(
                          "flex items-center gap-3 rounded-xl border p-2.5 text-left transition-colors",
                          active
                            ? "border-primary/40 bg-primary/[0.04]"
                            : "border-border hover:bg-muted/40",
                        )}
                      >
                        <span
                          className="flex h-12 w-14 shrink-0 items-end gap-1 rounded-lg p-1.5 ring-1 ring-black/5"
                          style={{ background: palette.background }}
                        >
                          <span
                            className="h-6 w-4 rounded-sm shadow-sm"
                            style={{ background: palette.surface }}
                          />
                          <span
                            className="h-8 w-4 rounded-sm shadow-sm"
                            style={{ background: palette.primary }}
                          />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="flex items-center gap-1.5 text-xs font-medium">
                            {palette.label}
                            {active ? <Check className="h-3.5 w-3.5 text-primary" /> : null}
                          </span>
                          <span className="mt-0.5 block text-[10px] text-muted-foreground">
                            {palette.description}
                          </span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              </section>

              <section className="ui-card p-5">
                <SectionTitle
                  icon={ImageIcon}
                  title="背景"
                  description="为画布添加纯色、渐变光晕、动态场景，或使用图片。"
                />
                <div className="mt-4 space-y-4">
                  <BackgroundPreview
                    background={theme.background}
                    image={theme.backgroundImage}
                  />
                  <OptionRow label="背景类型">
                    {backgrounds.map((background) => (
                      <Pill
                        key={background.value}
                        active={theme.background === background.value}
                        onClick={() => theme.set({ background: background.value })}
                      >
                        {background.label}
                      </Pill>
                    ))}
                  </OptionRow>
                  {theme.background === "animated" ? (
                    <div className="rounded-xl border border-border/60 bg-muted/25 p-3 text-[11px] leading-relaxed text-muted-foreground">
                      内置 WebGL 动态插画：包含草地、岩石、树丛、云朵与飘落粒子等动画，在工作区全屏播放。动态场景不读取上传图片，也不应用遮罩与模糊；开启“减少动效”或系统“减少动态效果”时将显示静态画面。
                    </div>
                  ) : null}
                  {theme.background === "image" ? (
                    <>
                      <ImageUpload
                        value={theme.backgroundImage}
                        onChange={(backgroundImage) => theme.set({ backgroundImage })}
                        category="background"
                        className="h-40 w-full"
                        actionLabel="上传背景图片"
                        cropAspect={16 / 9}
                        preview={false}
                        showTrigger={false}
                      />
                      <BackgroundSliders />
                    </>
                  ) : null}
                  <ComponentOpacitySlider />
                  <p className="text-[11px] text-muted-foreground">
                    {theme.background === "animated"
                      ? "组件不透明度作用于卡片、面板与浮层。"
                      : "建议使用 16:9 横图（至少 1920×1080）；组件不透明度作用于卡片、面板与浮层。"}
                  </p>
                </div>
              </section>

              <section className="ui-card p-5">
                <SectionTitle icon={EyeOff} title="界面元素" />
                <div className="mt-4 space-y-3">
                  <SwitchRow
                    id="back-to-top-switch"
                    label="置顶按钮开关"
                    description="打开时显示页面右下角的置顶按钮，关闭时隐藏。"
                    checked={!hideBackToTop}
                    onCheckedChange={(value) => setHideBackToTop(!value)}
                  />
                  <SwitchRow
                    id="mascot-switch"
                    label="人物开关"
                    description="打开时显示人物、左下角折叠头像及互动入口。"
                    checked={!hideMascot}
                    onCheckedChange={(value) => setHideMascot(!value)}
                  />
                </div>
              </section>

              <section className="ui-card p-5">
                <SectionTitle
                  icon={SlidersHorizontal}
                  title="可访问性"
                  description="减少动效并提高文字与边框对比度。"
                />
                <div className="mt-4 space-y-3">
                  <SwitchRow
                    id="reduce-motion"
                    label="减少动效"
                    description="几乎关闭过渡与动画，适合对动效敏感的用户。"
                    checked={theme.reduceMotion}
                    onCheckedChange={(checked) => theme.set({ reduceMotion: checked })}
                  />
                  <SwitchRow
                    id="high-contrast"
                    label="高对比度"
                    description="加深边框与次要文字，提升可读性。"
                    checked={theme.highContrast}
                    onCheckedChange={(checked) => theme.set({ highContrast: checked })}
                  />
                </div>
              </section>
            </div>

            <aside className="space-y-4">
              <section className="ui-card p-4">
                <h2 className="text-sm font-semibold tracking-tight">效果预览</h2>
                <div className="mt-3 rounded-lg border border-border/60 bg-background p-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold">花屿 Bloom Isle</span>
                    <Badge variant="secondary">预览</Badge>
                  </div>
                  <div className="mt-3 space-y-2">
                    <div className="h-2 w-3/4 rounded-full bg-muted" />
                    <div className="h-2 w-1/2 rounded-full bg-muted" />
                  </div>
                  <div className="mt-4 flex gap-2">
                    <span className="rounded-md bg-primary-solid px-2.5 py-1.5 text-[11px] font-medium text-primary-solid-foreground">
                      主按钮
                    </span>
                    <span className="rounded-md border border-border bg-card px-2.5 py-1.5 text-[11px]">
                      次按钮
                    </span>
                  </div>
                </div>
                <p className="mt-3 text-[11px] leading-relaxed text-muted-foreground">
                  外观只影响当前浏览器，不会写入后端。
                </p>
              </section>

              <section className="ui-card p-4">
                <SectionTitle
                  icon={Type}
                  title="字体风格"
                  description="选择界面正文与标题的字体气质，会同步到当前账号。"
                />
                <div className="mt-4">
                  <FontStylePicker
                    value={theme.fontFamily}
                    onChange={(fontFamily) => theme.set({ fontFamily })}
                    compact
                  />
                  <div className="mt-4 border-t border-border/60 pt-4">
                    <PersonalFontSizeControl />
                  </div>
                </div>
              </section>

              <section className="ui-card p-4">
                <SectionTitle
                  icon={SlidersHorizontal}
                  title="布局细节"
                  description="圆角、密度、侧栏样式、导航布局与界面缩放。"
                />
                <div className="mt-4 space-y-4">
                  <OptionRow label="圆角">
                    {radii.map((radius) => (
                      <Pill
                        key={radius.value}
                        active={theme.radius === radius.value}
                        onClick={() => theme.set({ radius: radius.value })}
                      >
                        {radius.label}
                      </Pill>
                    ))}
                  </OptionRow>
                  <OptionRow label="信息密度">
                    {densities.map((density) => (
                      <Pill
                        key={density.value}
                        active={theme.density === density.value}
                        onClick={() => theme.set({ density: density.value })}
                        title={density.hint}
                      >
                        {density.label}
                      </Pill>
                    ))}
                  </OptionRow>
                  <OptionRow label="侧栏风格">
                    {sidebars.map((sidebar) => (
                      <Pill
                        key={sidebar.value}
                        active={theme.sidebarStyle === sidebar.value}
                        onClick={() => theme.set({ sidebarStyle: sidebar.value })}
                        title={sidebar.hint}
                      >
                        {sidebar.label}
                      </Pill>
                    ))}
                  </OptionRow>
                  <OptionRow label="导航布局">
                    {navLayouts.map((layout) => (
                      <Pill
                        key={layout.value}
                        active={navLayout === layout.value}
                        onClick={() => setNavLayout(layout.value)}
                        title={layout.hint}
                      >
                        {layout.label}
                      </Pill>
                    ))}
                  </OptionRow>
                  <ScaleControl />
                  <SwitchRow
                    id="show-topbar"
                    label="显示顶部栏"
                    description="隐藏后可通过此开关或左侧栏重新显示；移动端会保留一个悬浮恢复按钮。"
                    checked={topbarVisible}
                    onCheckedChange={setTopbarVisible}
                  />
                </div>
              </section>

              <section className="ui-card p-4">
                <h2 className="text-sm font-semibold tracking-tight">主题方案</h2>
                <div className="mt-3 space-y-2">
                  <Button variant="outline" className="w-full justify-start" onClick={handleExport}>
                    <Download className="h-3.5 w-3.5" />
                    导出主题 JSON
                  </Button>
                  <Button
                    variant="outline"
                    className="w-full justify-start"
                    onClick={() => fileRef.current?.click()}
                  >
                    <Upload className="h-3.5 w-3.5" />
                    导入主题 JSON
                  </Button>
                  <input
                    ref={fileRef}
                    type="file"
                    accept="application/json,.json"
                    className="hidden"
                    onChange={(event) => {
                      const file = event.target.files?.[0];
                      if (file) void handleImport(file);
                    }}
                  />
                  <Button
                    variant="ghost"
                    className="w-full justify-start text-muted-foreground"
                    onClick={() => setResetOpen(true)}
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    恢复默认外观
                  </Button>
                </div>
              </section>
            </aside>
          </div>

          <ConfirmDialog
            open={resetOpen}
            onOpenChange={setResetOpen}
            title="恢复默认外观？"
            description="当前的颜色、圆角、密度、背景与可访问性设置都会被重置为默认值。"
            confirmText="恢复默认"
            onConfirm={() => {
              theme.reset();
              setResetOpen(false);
              toast.success("已恢复默认外观");
            }}
          />
        </TabsContent>

        {isAdmin ? (
          <TabsContent value="auth-appearance" className="mt-4">
            <p className="mb-4 rounded-lg border border-border/70 bg-muted/40 px-3 py-2 text-[11px] leading-relaxed text-muted-foreground">
              登录页外观仅管理员可见和可编辑，统一作用于登录与注册页，对所有访客生效；修改后自动保存。
            </p>
            <AuthBackgroundSection />
          </TabsContent>
        ) : null}

        <TabsContent value="account" className="mt-4">
          <AccountSettings />
        </TabsContent>
      </Tabs>
    </div>
  );
}

function AccountSettings() {
  const navigate = useNavigate();
  const user = useAuthStore((state) => state.user);
  const logout = useAuthStore((state) => state.logout);
  const bloom = useBloomTransition();
  const [loggingOut, setLoggingOut] = useState(false);
  const {
    register,
    handleSubmit,
    reset,
    setError,
    clearErrors,
    formState: { errors, isSubmitting },
  } = useForm<PasswordValues>({
    resolver: zodResolver(passwordSchema),
    defaultValues: { oldPassword: "", emailCode: "", newPassword: "", confirmPassword: "" },
  });
  const [mode, setMode] = useState<PasswordMode>("password");
  const email = user?.email ?? "";

  const switchMode = (next: PasswordMode) => {
    setMode(next);
    clearErrors(["oldPassword", "emailCode"]);
  };

  const changePassword = async (values: PasswordValues) => {
    if (mode === "password" && !values.oldPassword?.trim()) {
      setError("oldPassword", { type: "manual", message: "请输入原密码" });
      return;
    }
    if (mode === "email") {
      if (!email) {
        toast.error("当前账号未绑定邮箱", "请先在个人中心绑定邮箱后再使用验证码修改密码。");
        return;
      }
      if (!/^\d{6}$/.test(values.emailCode ?? "")) {
        setError("emailCode", { type: "manual", message: "请输入 6 位数字验证码" });
        return;
      }
    }
    try {
      await authService.changePassword({
        oldPassword: mode === "password" ? values.oldPassword : undefined,
        emailCode: mode === "email" ? values.emailCode : undefined,
        newPassword: values.newPassword,
      });
      toast.success("密码已更新", "请使用新密码重新登录。");
      reset();
      bloom.play({
        run: async () => {
          await logout();
          navigate("/login", { replace: true });
        },
      });
    } catch (error) {
      if (error instanceof ApiError && error.code === ERROR_CODES.PASSWORD_INCORRECT) {
        setError("oldPassword", { type: "server", message: "原密码不正确" });
        return;
      }
      if (error instanceof ApiError && error.code === ERROR_CODES.EMAIL_CODE_INVALID) {
        setError("emailCode", { type: "server", message: "验证码错误或已过期，请重新获取" });
        return;
      }
      toast.error("密码修改失败", getErrorMessage(error));
    }
  };

  const handleLogout = () => {
    setLoggingOut(true);
    bloom.play({
      run: async () => {
        await logout();
        navigate("/login", { replace: true });
      },
      onComplete: () => setLoggingOut(false),
    });
  };

  return (
    <div className="grid items-start gap-5 lg:grid-cols-[1fr_320px]">
      <section className="ui-card p-5 md:p-6">
        <h2 className="flex items-center gap-2 text-base font-semibold tracking-tight">
          <KeyRound className="h-4 w-4 text-primary" />
          修改密码
        </h2>
        <p className="mt-1 text-xs text-muted-foreground">
          可使用原密码，或通过绑定邮箱的验证码修改密码。修改成功后当前登录会失效，需要重新登录。
        </p>
        <form
          onSubmit={handleSubmit(changePassword)}
          noValidate
          className="mt-5 max-w-md space-y-4"
        >
          <OptionRow label="验证方式">
            <Pill active={mode === "password"} onClick={() => switchMode("password")}>
              原密码
            </Pill>
            <Pill active={mode === "email"} onClick={() => switchMode("email")}>
              邮箱验证码
            </Pill>
          </OptionRow>
          {mode === "password" ? (
            <div className="space-y-1.5">
              <Label htmlFor="oldPassword">原密码 *</Label>
              <Input
                id="oldPassword"
                type="password"
                autoComplete="current-password"
                aria-invalid={Boolean(errors.oldPassword)}
                {...register("oldPassword")}
              />
              {errors.oldPassword ? (
                <p className="text-xs text-destructive">{errors.oldPassword.message}</p>
              ) : null}
            </div>
          ) : email ? (
            <>
              <div className="space-y-1.5">
                <Label>绑定邮箱</Label>
                <div className="flex h-10 items-center rounded-lg border border-border bg-muted/30 px-3 text-xs text-muted-foreground">
                  {email}
                </div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="emailCode">邮箱验证码 *</Label>
                <EmailCodeField
                  id="emailCode"
                  email={email}
                  scene="CHANGE_PASSWORD"
                  registration={register("emailCode")}
                  invalid={Boolean(errors.emailCode)}
                  onEmailInvalid={() => setError("emailCode", { message: "当前邮箱不可用" })}
                  onError={(message) => toast.error("验证码发送失败", message)}
                />
                {errors.emailCode ? (
                  <p className="text-xs text-destructive">{errors.emailCode.message}</p>
                ) : null}
              </div>
              <p className="text-[11px] leading-relaxed text-muted-foreground">
                验证码将发送到当前账号绑定的邮箱，5 分钟内有效。
              </p>
            </>
          ) : (
            <p className="rounded-lg border border-warning/30 bg-warning/10 px-3 py-2 text-[11px] leading-relaxed text-warning">
              当前账号未绑定邮箱，请先在个人中心绑定邮箱后再使用验证码修改密码。
            </p>
          )}
          <div className="space-y-1.5">
            <Label htmlFor="newPassword">新密码 *</Label>
            <Input
              id="newPassword"
              type="password"
              autoComplete="new-password"
              aria-invalid={Boolean(errors.newPassword)}
              {...register("newPassword")}
            />
            {errors.newPassword ? (
              <p className="text-xs text-destructive">{errors.newPassword.message}</p>
            ) : null}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="confirmPassword">确认新密码 *</Label>
            <Input
              id="confirmPassword"
              type="password"
              autoComplete="new-password"
              aria-invalid={Boolean(errors.confirmPassword)}
              {...register("confirmPassword")}
            />
            {errors.confirmPassword ? (
              <p className="text-xs text-destructive">{errors.confirmPassword.message}</p>
            ) : null}
          </div>
          <Button type="submit" loading={isSubmitting}>
            保存新密码
          </Button>
        </form>
      </section>

      <aside className="space-y-4">
        <section className="ui-card p-5">
          <h2 className="text-sm font-semibold tracking-tight">当前账号</h2>
          <dl className="mt-3 space-y-2.5 text-xs">
            <div className="flex items-center justify-between">
              <dt className="text-muted-foreground">用户名</dt>
              <dd className="font-medium">{user?.username ?? "—"}</dd>
            </div>
            <div className="flex items-center justify-between">
              <dt className="text-muted-foreground">角色</dt>
              <dd>{roleLabelOf(user?.role, user?.roleLabel) || "—"}</dd>
            </div>
            <div className="flex items-center justify-between">
              <dt className="text-muted-foreground">状态</dt>
              <dd>{user?.statusLabel ?? "—"}</dd>
            </div>
          </dl>
          <Button
            variant="outline"
            className="mt-4 w-full"
            onClick={handleLogout}
            loading={loggingOut}
          >
            <LogOut className="h-3.5 w-3.5" />
            退出登录
          </Button>
        </section>
      </aside>
    </div>
  );
}

function ScaleControl() {
  const scale = useThemeStore((state) => state.scale);
  const set = useThemeStore((state) => state.set);

  return (
    <div>
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="font-medium">界面缩放</span>
        <div className="flex items-center gap-2">
          <span className="text-muted-foreground tabular">{Math.round(scale * 100)}%</span>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-6 px-1.5 text-[11px] text-muted-foreground"
            onClick={() => set({ scale: 1 })}
            disabled={scale === 1}
            title="重置为 100%"
          >
            <RotateCcw className="h-3 w-3" />
            重置
          </Button>
        </div>
      </div>
      <RangeSlider
        min={0.9}
        max={1.1}
        step={0.001}
        value={scale}
        onChange={(next) => set({ scale: next })}
        className="mt-2 w-full"
        aria-label="界面缩放"
      />
      <p className="mt-1 text-[11px] text-muted-foreground">建议保持在 90% - 110% 之间。</p>
    </div>
  );
}

function PersonalFontSizeControl() {
  const fontSize = useThemeStore((state) => state.fontSize);
  const set = useThemeStore((state) => state.set);

  return (
    <FontSizeControl
      value={fontSize}
      onChange={(next) => set({ fontSize: Number(next.toFixed(1)) })}
    />
  );
}

function FontSizeControl({
  value,
  onChange,
  hint = "调整界面正文与标题的基准字号，默认 14px。",
}: {
  value: number;
  onChange: (value: number) => void;
  hint?: string;
}) {
  const reset = Math.abs(value - DEFAULT_FONT_SIZE) < 0.001;
  return (
    <div>
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="font-medium">字体大小</span>
        <div className="flex items-center gap-2">
          <span className="text-muted-foreground tabular">
            {Number.isInteger(value) ? value : value.toFixed(1)}px
          </span>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-6 px-1.5 text-[11px] text-muted-foreground"
            onClick={() => onChange(DEFAULT_FONT_SIZE)}
            disabled={reset}
            title={`重置为 ${DEFAULT_FONT_SIZE}px`}
          >
            <RotateCcw className="h-3 w-3" />
            重置
          </Button>
        </div>
      </div>
      <RangeSlider
        min={MIN_FONT_SIZE}
        max={MAX_FONT_SIZE}
        step={0.1}
        value={value}
        onChange={onChange}
        className="mt-2 w-full"
        aria-label="字体大小"
      />
      <p className="mt-1 text-[11px] text-muted-foreground">{hint}</p>
    </div>
  );
}

function BackgroundSliders() {
  const backgroundOpacity = useThemeStore((state) => state.backgroundOpacity);
  const backgroundBlur = useThemeStore((state) => state.backgroundBlur);
  const set = useThemeStore((state) => state.set);

  return (
    <>
      <div className="grid gap-4 sm:grid-cols-3">
        <div>
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium">遮罩不透明度</span>
            <span className="text-muted-foreground tabular">
              {Math.round(backgroundOpacity * 100)}%
            </span>
          </div>
          <RangeSlider
            min={0.4}
            max={0.98}
            step={0.001}
            value={backgroundOpacity}
            onChange={(next) => set({ backgroundOpacity: next })}
            className="mt-2 w-full"
            aria-label="背景遮罩不透明度"
          />
        </div>
        <div>
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium">背景模糊</span>
            <span className="text-muted-foreground tabular">
              {Math.round(backgroundBlur)}px
            </span>
          </div>
          <RangeSlider
            min={0}
            max={20}
            step={0.1}
            value={backgroundBlur}
            onChange={(next) => set({ backgroundBlur: next })}
            className="mt-2 w-full"
            aria-label="背景模糊"
          />
        </div>
      </div>
      <div className="flex justify-end">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="h-7 px-2 text-[11px] text-muted-foreground"
          onClick={() =>
            set({
              backgroundOpacity: DEFAULT_BACKGROUND_OPACITY,
              backgroundBlur: DEFAULT_BACKGROUND_BLUR,
            })
          }
          disabled={
            backgroundOpacity === DEFAULT_BACKGROUND_OPACITY &&
            backgroundBlur === DEFAULT_BACKGROUND_BLUR
          }
        >
          <RotateCcw className="h-3 w-3" />
          重置遮罩与模糊
        </Button>
      </div>
    </>
  );
}

function ComponentOpacitySlider() {
  const componentOpacity = useThemeStore((state) => state.componentOpacity);
  const set = useThemeStore((state) => state.set);

  return (
    <div className="rounded-xl border border-border/60 bg-muted/25 p-3">
      <div className="flex items-center justify-between text-xs">
        <span className="font-medium">组件不透明度</span>
        <div className="flex items-center gap-2">
          <span className="text-muted-foreground tabular">
            {Math.round(componentOpacity * 100)}%
          </span>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-6 px-1.5 text-[10px] text-muted-foreground"
            onClick={() => set({ componentOpacity: DEFAULT_COMPONENT_OPACITY })}
            disabled={componentOpacity === DEFAULT_COMPONENT_OPACITY}
          >
            <RotateCcw className="h-3 w-3" />
            重置
          </Button>
        </div>
      </div>
      <RangeSlider
        min={0.4}
        max={1}
        step={0.001}
        value={componentOpacity}
        onChange={(next) => set({ componentOpacity: next })}
        className="mt-2 w-full"
        aria-label="组件不透明度"
      />
      <p className="mt-1 text-[11px] text-muted-foreground">
        调整卡片、面板与浮层背景的透明度，文字保持不透明；建议不低于 60%。
      </p>
    </div>
  );
}

type AuthBackgroundType = "none" | "gradient" | "image" | "animated";

interface AuthBackgroundDraft {
  image: string;
  opacity: number;
  blur: number;
  component: number;
  palette: PaletteId;
  accent: AccentId;
  customAccent: string;
  font: FontFamilyId;
  fontSize: number;
  showMascot: boolean;
  showBackToTop: boolean;
}

const AUTH_BG_DEFAULTS: AuthBackgroundDraft = {
  image: "",
  opacity: 0.78,
  blur: 0,
  component: 1,
  palette: "default",
  accent: "sky",
  customAccent: "#38bdf8",
  font: "default",
  fontSize: DEFAULT_FONT_SIZE,
  showMascot: true,
  showBackToTop: true,
};

const AUTH_CUSTOM_ACCENT_PATTERN = /^#[0-9a-fA-F]{6}$/;

/** 服务端只接受整数模糊值，比较与提交前统一归一化，避免滑块反复触发保存。 */
function serializeAuthDraft(draft: AuthBackgroundDraft, type: AuthBackgroundType) {
  return JSON.stringify({
    type,
    image: draft.image,
    opacity: Number(draft.opacity.toFixed(3)),
    blur: Math.round(draft.blur),
    component: Number(draft.component.toFixed(3)),
    palette: draft.palette,
    accent: draft.accent,
    customAccent: draft.accent === "custom" ? draft.customAccent.toLowerCase() : "",
    font: draft.font,
    fontSize: Number(draft.fontSize.toFixed(1)),
    showMascot: draft.showMascot,
    showBackToTop: draft.showBackToTop,
  });
}

function AuthBackgroundSection() {
  const queryClient = useQueryClient();
  const { data, isLoading } = useAuthBackgroundQuery();
  const [draft, setDraft] = useState<AuthBackgroundDraft>(AUTH_BG_DEFAULTS);
  const [type, setType] = useState<AuthBackgroundType>("none");
  const [hexDraft, setHexDraft] = useState(AUTH_BG_DEFAULTS.customAccent);
  const hydratedRef = useRef(false);
  const savedRef = useRef(serializeAuthDraft(AUTH_BG_DEFAULTS, "none"));

  useEffect(() => {
    setHexDraft(draft.customAccent);
  }, [draft.customAccent]);

  useEffect(() => {
    if (hydratedRef.current || !data) return;
    const next: AuthBackgroundDraft = {
      image: data.imageUrl ?? "",
      opacity: data.backgroundOpacity ?? AUTH_BG_DEFAULTS.opacity,
      blur: data.backgroundBlur ?? AUTH_BG_DEFAULTS.blur,
      component: data.componentOpacity ?? AUTH_BG_DEFAULTS.component,
      palette: data.palette ?? AUTH_BG_DEFAULTS.palette,
      accent: data.accent ?? AUTH_BG_DEFAULTS.accent,
      customAccent: data.customAccent ?? AUTH_BG_DEFAULTS.customAccent,
      font: data.fontFamily ?? AUTH_BG_DEFAULTS.font,
      fontSize: data.fontSize ?? AUTH_BG_DEFAULTS.fontSize,
      showMascot: data.showMascot ?? AUTH_BG_DEFAULTS.showMascot,
      showBackToTop: data.showBackToTop ?? AUTH_BG_DEFAULTS.showBackToTop,
    };
    const storedType = (data.backgroundType ?? (next.image ? "IMAGE" : "NONE")).toLowerCase();
    const nextType: AuthBackgroundType =
      storedType === "gradient"
        ? "gradient"
        : storedType === "image"
          ? "image"
          : storedType === "animated"
            ? "animated"
            : "none";
    setDraft(next);
    setType(nextType);
    savedRef.current = serializeAuthDraft(next, nextType);
    hydratedRef.current = true;
  }, [data]);

  const save = useMutation({
    mutationFn: ({ next, mode }: { next: AuthBackgroundDraft; mode: AuthBackgroundType }) =>
      appearanceService.updateAuthBackground({
        backgroundType:
          mode === "none"
            ? "NONE"
            : mode === "gradient"
              ? "GRADIENT"
              : mode === "animated"
                ? "ANIMATED"
                : "IMAGE",
        imageUrl: mode === "none" ? "" : next.image,
        backgroundOpacity: next.opacity,
        backgroundBlur: Math.round(next.blur),
        componentOpacity: next.component,
        palette: next.palette,
        accent: next.accent,
        customAccent: AUTH_CUSTOM_ACCENT_PATTERN.test(next.customAccent)
          ? next.customAccent.toLowerCase()
          : undefined,
        fontFamily: next.font,
        fontSize: Number(next.fontSize.toFixed(1)),
        showMascot: next.showMascot,
        showBackToTop: next.showBackToTop,
      }),
    onSuccess: (result, variables) => {
      queryClient.setQueryData(queryKeys.authBackground, result);
      savedRef.current = serializeAuthDraft(
        {
          image: result.imageUrl ?? "",
          opacity: result.backgroundOpacity ?? AUTH_BG_DEFAULTS.opacity,
          blur: result.backgroundBlur ?? AUTH_BG_DEFAULTS.blur,
          component: result.componentOpacity ?? AUTH_BG_DEFAULTS.component,
          palette: result.palette ?? AUTH_BG_DEFAULTS.palette,
          accent: result.accent ?? AUTH_BG_DEFAULTS.accent,
          customAccent: result.customAccent ?? AUTH_BG_DEFAULTS.customAccent,
          font: result.fontFamily ?? AUTH_BG_DEFAULTS.font,
          fontSize: result.fontSize ?? AUTH_BG_DEFAULTS.fontSize,
          showMascot: result.showMascot ?? AUTH_BG_DEFAULTS.showMascot,
          showBackToTop: result.showBackToTop ?? AUTH_BG_DEFAULTS.showBackToTop,
        },
        variables.mode,
      );
    },
    onError: (error) => toast.error("登录页外观保存失败", getErrorMessage(error)),
  });
  const { mutate } = save;

  // 滑块拖动时只更新本地预览，停顿 600ms 后整体同步到服务端。
  useEffect(() => {
    if (!hydratedRef.current) return;
    // 自定义强调色尚未输入完整时不提交，避免服务端校验失败。
    if (draft.accent === "custom" && !AUTH_CUSTOM_ACCENT_PATTERN.test(draft.customAccent)) return;
    const payload = serializeAuthDraft(draft, type);
    if (payload === savedRef.current) return;
    const timer = setTimeout(() => mutate({ next: draft, mode: type }), 600);
    return () => clearTimeout(timer);
  }, [draft, type, mutate]);

  const patchDraft = (patch: Partial<AuthBackgroundDraft>) =>
    setDraft((current) => ({ ...current, ...patch }));

  const handleHexChange = (value: string) => {
    setHexDraft(value);
    if (AUTH_CUSTOM_ACCENT_PATTERN.test(value)) {
      patchDraft({ accent: "custom", customAccent: value });
    }
  };

  return (
    <div className="grid gap-5 xl:grid-cols-[1fr_300px]">
      <div className="space-y-5">
        <section className="ui-card p-5">
          <SectionTitle
            icon={Palette}
            title="强调色"
            description="用于登录页的按钮、链接与选中状态。"
          />
          <div className="mt-4 flex flex-wrap gap-2">
            {accents.map((accent) => {
              const active = draft.accent === accent.value;
              return (
                <button
                  key={accent.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => patchDraft({ accent: accent.value })}
                  className={cn(
                    "flex h-9 items-center gap-1.5 rounded-full border px-3 text-xs transition-colors",
                    active
                      ? "border-primary/40 bg-primary/[0.06]"
                      : "border-border hover:bg-muted/40",
                  )}
                >
                  <span
                    className="h-3.5 w-3.5 rounded-full"
                    style={{ background: accent.color }}
                  />
                  {accent.label}
                </button>
              );
            })}
            <button
              type="button"
              aria-pressed={draft.accent === "custom"}
              onClick={() => patchDraft({ accent: "custom" })}
              className={cn(
                "flex h-9 items-center gap-1.5 rounded-full border px-3 text-xs transition-colors",
                draft.accent === "custom"
                  ? "border-primary/40 bg-primary/[0.06]"
                  : "border-border hover:bg-muted/40",
              )}
            >
              <span
                className="h-3.5 w-3.5 rounded-full ring-1 ring-border"
                style={{ background: draft.customAccent }}
              />
              自定义
            </button>
          </div>
          <div className="mt-4 flex flex-wrap items-end gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="auth-custom-accent">自定义颜色</Label>
              <div className="flex items-center gap-2">
                <input
                  id="auth-custom-accent"
                  type="color"
                  value={AUTH_CUSTOM_ACCENT_PATTERN.test(draft.customAccent) ? draft.customAccent : "#38bdf8"}
                  onChange={(event) =>
                    patchDraft({ accent: "custom", customAccent: event.target.value })
                  }
                  className="h-9 w-12 cursor-pointer rounded-md border border-border bg-card p-1"
                />
                <Input
                  value={hexDraft}
                  onChange={(event) => handleHexChange(event.target.value.trim())}
                  onBlur={() => {
                    if (!AUTH_CUSTOM_ACCENT_PATTERN.test(hexDraft)) setHexDraft(draft.customAccent);
                  }}
                  className="w-32 font-mono-ui"
                  aria-label="登录页自定义强调色十六进制值"
                />
              </div>
            </div>
            <p className="text-[11px] text-muted-foreground">
              输入 6 位十六进制颜色后立即生效。
            </p>
          </div>
        </section>

        <section className="ui-card p-5">
          <SectionTitle
            icon={Palette}
            title="表面配色"
            description="登录页与注册页共用的整体色彩气质，不影响访客个人偏好。"
          />
          <div className="mt-4 grid gap-2 sm:grid-cols-2">
            {palettes.map((palette) => {
              const active = draft.palette === palette.value;
              return (
                <button
                  key={palette.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => patchDraft({ palette: palette.value })}
                  className={cn(
                    "flex items-center gap-3 rounded-xl border p-2.5 text-left transition-colors",
                    active
                      ? "border-primary/40 bg-primary/[0.04]"
                      : "border-border hover:bg-muted/40",
                  )}
                >
                  <span
                    className="flex h-12 w-14 shrink-0 items-end gap-1 rounded-lg p-1.5 ring-1 ring-black/5"
                    style={{ background: palette.background }}
                  >
                    <span
                      className="h-6 w-4 rounded-sm shadow-sm"
                      style={{ background: palette.surface }}
                    />
                    <span
                      className="h-8 w-4 rounded-sm shadow-sm"
                      style={{ background: palette.primary }}
                    />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-1.5 text-xs font-medium">
                      {palette.label}
                      {active ? <Check className="h-3.5 w-3.5 text-primary" /> : null}
                    </span>
                    <span className="mt-0.5 block text-[10px] text-muted-foreground">
                      {palette.description}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        <section className="ui-card p-5">
          <SectionTitle
            icon={LogIn}
            title="登录页背景"
            description="登录与注册页共用，对所有访客生效。"
          />
          <div className="mt-4 space-y-4">
            <OptionRow label="背景类型">
              <Pill active={type === "none"} onClick={() => setType("none")}>
                纯色
              </Pill>
              <Pill active={type === "gradient"} onClick={() => setType("gradient")}>
                渐变光晕
              </Pill>
              <Pill active={type === "animated"} onClick={() => setType("animated")}>
                动态场景
              </Pill>
              <Pill active={type === "image"} onClick={() => setType("image")}>
                自定义图片
              </Pill>
            </OptionRow>
            {type === "animated" ? (
              <div className="rounded-xl border border-border/60 bg-muted/25 p-3 text-[11px] leading-relaxed text-muted-foreground">
                内置 WebGL 动态插画：包含草地、岩石、树丛、云朵与飘落粒子等动画，在登录与注册页全屏播放。动态场景不读取上传图片，也不应用遮罩与模糊；访客开启系统“减少动态效果”时将显示静态画面。
              </div>
            ) : null}
            {type === "image" ? (
              <>
                <ImageUpload
                  value={draft.image}
                  onChange={(image) => patchDraft({ image })}
                  category="background"
                  className="h-40 w-full"
                  actionLabel="上传背景图片"
                  cropAspect={16 / 9}
                  preview={false}
                  showTrigger={false}
                  disabled={isLoading}
                />
                <AuthBackgroundSliders draft={draft} onChange={patchDraft} />
              </>
            ) : null}
            <AuthComponentOpacitySlider draft={draft} onChange={patchDraft} />
            <p className="text-[11px] text-muted-foreground">
              {type === "animated"
                ? "组件不透明度作用于登录卡片与左侧介绍栏，改动会自动保存。"
                : "建议使用 16:9 横图（至少 1920×1080）；组件不透明度作用于登录卡片与左侧介绍栏。"}
            </p>
          </div>
        </section>

        <section className="ui-card p-5">
          <SectionTitle icon={EyeOff} title="界面元素" />
          <div className="mt-4 space-y-3">
            <SwitchRow
              id="auth-back-to-top-switch"
              label="置顶按钮开关"
              description="打开时显示页面右下角的置顶按钮，关闭时隐藏。"
              checked={draft.showBackToTop}
              onCheckedChange={(checked) => patchDraft({ showBackToTop: checked })}
            />
            <SwitchRow
              id="auth-mascot-switch"
              label="人物开关"
              description="打开时显示人物、左下角折叠头像及互动入口。"
              checked={draft.showMascot}
              onCheckedChange={(checked) => patchDraft({ showMascot: checked })}
            />
          </div>
        </section>

        <section className="ui-card p-5">
          <SectionTitle
            icon={Monitor}
            title="生效说明"
            description="登录页外观是全局配置，仅管理员可以修改。"
          />
          <ul className="mt-4 space-y-2 text-xs leading-relaxed text-muted-foreground">
            <li>· 表面配色、强调色与字体风格只作用于登录 / 注册页，不会改变已登录用户自己的外观偏好。</li>
            <li>· 同时作用于登录页与注册页的背景区域，所有访客共享。</li>
            <li>· 自定义图片会先上传到图床，再作为背景地址保存。</li>
            <li>· 动态场景为内置 WebGL 动画，不读取上传图片，也不应用遮罩与模糊。</li>
            <li>· 拖动滑块后约 0.6 秒自动保存，无需手动提交。</li>
          </ul>
        </section>
      </div>

      <aside className="space-y-4">
        <section className="ui-card p-4">
          <h2 className="text-sm font-semibold tracking-tight">效果预览</h2>
          <div className="mt-3">
            <AuthBackgroundPreview draft={draft} type={type} />
          </div>
          <p className="mt-2 text-[11px] leading-relaxed text-muted-foreground">
            预览与登录页使用同一套配色、字体与背景配置；动态场景会在预览中播放同一段 WebGL 动画。
          </p>
        </section>
        <section className="ui-card p-4">
          <SectionTitle
            icon={Type}
            title="字体风格"
            description="登录页与注册页共用的字体气质，不影响访客个人偏好。"
          />
          <div className="mt-3">
            <FontStylePicker
              value={draft.font}
              onChange={(font) => patchDraft({ font })}
              compact
            />
            <div className="mt-4 border-t border-border/60 pt-4">
              <FontSizeControl
                value={draft.fontSize}
                onChange={(fontSize) => patchDraft({ fontSize })}
                hint="作用于登录页与注册页的正文和标题，默认 14px。"
              />
            </div>
          </div>
        </section>
      </aside>
    </div>
  );
}

function AuthBackgroundPreview({
  draft,
  type,
}: {
  draft: AuthBackgroundDraft;
  type: AuthBackgroundType;
}) {
  const image = resolveImageUrl(draft.image) ?? "";
  const [brokenUrl, setBrokenUrl] = useState<string | null>(null);
  const hasImage = type === "image" && image.length > 0 && image !== brokenUrl;
  const showAmbient = type === "none" || (type === "image" && !hasImage);
  const isAnimated = type === "animated";
  const label =
    type === "none"
      ? "纯色"
      : type === "gradient"
        ? "渐变光晕"
        : isAnimated
          ? "动态场景"
          : hasImage
            ? "自定义图片"
            : "等待上传图片";

  return (
    <AuthThemeScope
      palette={draft.palette}
      accent={draft.accent}
      customAccent={draft.customAccent}
      fontFamily={draft.font}
      className="relative h-40 overflow-hidden rounded-xl border border-border/60 bg-background"
    >
      {showAmbient ? (
        <div
          className="absolute inset-0"
          style={{ background: AUTH_AMBIENT_BACKGROUND }}
        />
      ) : null}
      {type === "gradient" ? (
        <div
          className="absolute inset-0"
          style={{ backgroundImage: AUTH_GRADIENT_BACKGROUND }}
        />
      ) : null}
      {isAnimated ? <DynamicSceneBackground title="动态场景预览" /> : null}
      {hasImage ? (
        <>
          <img
            src={image}
            alt=""
            className="absolute inset-0 h-full w-full object-cover"
            style={{
              filter: `blur(${draft.blur}px)`,
              transform: draft.blur > 0 ? "scale(1.08)" : undefined,
            }}
            onError={() => setBrokenUrl(image)}
          />
          <div
            className="absolute inset-0"
            style={{ backgroundColor: "var(--background)", opacity: draft.opacity }}
          />
        </>
      ) : null}
      <div className="relative z-10 flex h-full flex-col justify-between p-3">
        <div className="flex items-start justify-between gap-3">
          <Badge variant="overlay" className="text-[10px]">
            登录页背景
          </Badge>
          <Badge variant="overlay" className="text-[10px]">
            {label}
          </Badge>
        </div>
        {isAnimated ? null : (
          <div
            className="max-w-[72%] rounded-lg border border-border/60 p-2.5 shadow-sm backdrop-blur-sm"
            style={{
              backgroundColor: `color-mix(in oklab, var(--card) ${Math.round(
                draft.component * 100,
              )}%, transparent)`,
            }}
          >
            <p className="text-[11px] font-semibold">登录页效果实时预览</p>
            <div className="mt-1.5 h-1.5 w-24 rounded-full bg-muted" />
            <div className="mt-1 h-1.5 w-16 rounded-full bg-muted" />
            <span className="mt-2 inline-flex rounded-md bg-primary-solid px-2 py-1 text-[10px] font-medium text-primary-solid-foreground">
              主按钮
            </span>
            {type === "image" ? (
              <p className="mt-1.5 text-[10px] text-muted-foreground tabular">
                遮罩 {Math.round(draft.opacity * 100)}% · 模糊 {Math.round(draft.blur)}px ·
                组件 {Math.round(draft.component * 100)}%
              </p>
            ) : null}
          </div>
        )}
      </div>
    </AuthThemeScope>
  );
}

function AuthBackgroundSliders({
  draft,
  onChange,
}: {
  draft: AuthBackgroundDraft;
  onChange: (patch: Partial<AuthBackgroundDraft>) => void;
}) {
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium">遮罩不透明度</span>
            <span className="text-muted-foreground tabular">
              {Math.round(draft.opacity * 100)}%
            </span>
          </div>
          <RangeSlider
            min={0.4}
            max={0.98}
            step={0.001}
            value={draft.opacity}
            onChange={(opacity) => onChange({ opacity })}
            className="mt-2 w-full"
            aria-label="登录页遮罩不透明度"
          />
        </div>
        <div>
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium">背景模糊</span>
            <span className="text-muted-foreground tabular">{Math.round(draft.blur)}px</span>
          </div>
          <RangeSlider
            min={0}
            max={20}
            step={0.1}
            value={draft.blur}
            onChange={(blur) => onChange({ blur })}
            className="mt-2 w-full"
            aria-label="登录页背景模糊"
          />
        </div>
      </div>
      <div className="flex justify-end">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="h-7 px-2 text-[11px] text-muted-foreground"
          onClick={() => onChange({ opacity: AUTH_BG_DEFAULTS.opacity, blur: AUTH_BG_DEFAULTS.blur })}
          disabled={
            draft.opacity === AUTH_BG_DEFAULTS.opacity && draft.blur === AUTH_BG_DEFAULTS.blur
          }
        >
          <RotateCcw className="h-3 w-3" />
          重置遮罩与模糊
        </Button>
      </div>
    </>
  );
}

function AuthComponentOpacitySlider({
  draft,
  onChange,
}: {
  draft: AuthBackgroundDraft;
  onChange: (patch: Partial<AuthBackgroundDraft>) => void;
}) {
  return (
    <div className="rounded-xl border border-border/60 bg-muted/25 p-3">
      <div className="flex items-center justify-between text-xs">
        <span className="font-medium">组件不透明度</span>
        <div className="flex items-center gap-2">
          <span className="text-muted-foreground tabular">
            {Math.round(draft.component * 100)}%
          </span>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-6 px-1.5 text-[10px] text-muted-foreground"
            onClick={() => onChange({ component: AUTH_BG_DEFAULTS.component })}
            disabled={draft.component === AUTH_BG_DEFAULTS.component}
          >
            <RotateCcw className="h-3 w-3" />
            重置
          </Button>
        </div>
      </div>
      <RangeSlider
        min={0.4}
        max={1}
        step={0.001}
        value={draft.component}
        onChange={(component) => onChange({ component })}
        className="mt-2 w-full"
        aria-label="登录页组件不透明度"
      />
      <p className="mt-1 text-[11px] text-muted-foreground">
        调整登录卡片与左侧介绍栏的透明度，文字保持不透明；改动会自动保存。
      </p>
    </div>
  );
}

function BackgroundPreview({
  background,
  image,
}: {
  background: BackgroundId;
  image: string;
}) {
  const opacity = useThemeStore((state) => state.backgroundOpacity);
  const blur = useThemeStore((state) => state.backgroundBlur);
  const reduceMotionSetting = useThemeStore((state) => state.reduceMotion);
  const systemReducedMotion = useReducedMotion();
  const reducedMotion = Boolean(systemReducedMotion || reduceMotionSetting);
  const hasImage = background === "image" && image.trim().length > 0;
  const isAnimated = background === "animated";
  const label =
    background === "solid"
      ? "纯色"
      : background === "gradient"
        ? "渐变光晕"
        : isAnimated
          ? "动态场景"
          : hasImage
            ? "自定义图片"
            : "等待上传图片";

  return (
    <div className="relative h-40 overflow-hidden rounded-xl border border-border/60 bg-background">
      <div
        className="app-background pointer-events-none absolute inset-0 overflow-hidden"
        aria-hidden="true"
      >
        {isAnimated ? <DynamicSceneBackground active={!reducedMotion} /> : null}
      </div>
      <div className="relative z-10 flex h-full flex-col justify-between p-3">
        <div className="flex items-start justify-between gap-3">
          <Badge variant="overlay" className="text-[10px]">
            页面背景
          </Badge>
          <Badge variant="overlay" className="text-[10px]">
            {label}
          </Badge>
        </div>
        {isAnimated ? null : (
          <div className="max-w-[72%] rounded-lg border border-border/60 bg-card/88 p-2.5 shadow-sm backdrop-blur-sm">
            <p className="text-[11px] font-semibold">背景效果实时预览</p>
            <div className="mt-1.5 h-1.5 w-24 rounded-full bg-muted" />
            <div className="mt-1 h-1.5 w-16 rounded-full bg-muted" />
            {background === "image" ? (
              <p className="mt-1.5 text-[10px] text-muted-foreground tabular">
                遮罩 {Math.round(opacity * 100)}% · 模糊 {Math.round(blur)}px
              </p>
            ) : null}
          </div>
        )}
      </div>
    </div>
  );
}

function FontStylePicker({
  value,
  onChange,
  compact = false,
}: {
  value: FontFamilyId;
  onChange: (value: FontFamilyId) => void;
  compact?: boolean;
}) {
  return (
    <div className={cn("grid gap-2", !compact && "sm:grid-cols-2")}>
      {fontFamilies.map((font) => {
        const active = value === font.value;
        return (
          <button
            key={font.value}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(font.value)}
            className={cn(
              "rounded-xl border p-2.5 text-left transition-colors",
              active
                ? "border-primary/40 bg-primary/[0.04]"
                : "border-border hover:bg-muted/40",
            )}
          >
            <span
              data-font={font.value}
              className="block rounded-lg border border-border/60 bg-background px-3 py-2.5"
            >
              <span className="flex items-baseline justify-between gap-2">
                <span className="font-display text-lg leading-none">花屿</span>
                <span className="text-[10px] text-muted-foreground">Bloom Isle</span>
              </span>
              <span className="mt-1.5 block truncate text-[11px] text-muted-foreground">
                朝露玫瑰 · 春日花礼
              </span>
            </span>
            <span className="mt-2 flex items-center gap-1.5 text-xs font-medium">
              {font.label}
              {active ? <Check className="h-3.5 w-3.5 text-primary" /> : null}
            </span>
            <span className="mt-0.5 block text-[10px] text-muted-foreground">
              {font.description}
            </span>
          </button>
        );
      })}
    </div>
  );
}

function SectionTitle({
  icon: Icon,
  title,
  description,
}: {
  icon: LucideIcon;
  title: string;
  description?: string;
}) {
  return (
    <div className="flex items-start gap-2.5">
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
        <Icon className="h-4 w-4" />
      </span>
      <div>
        <h2 className="text-sm font-semibold tracking-tight">{title}</h2>
        {description ? (
          <p className="mt-0.5 text-[11px] text-muted-foreground">{description}</p>
        ) : null}
      </div>
    </div>
  );
}

function OptionRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <span className="text-xs font-medium">{label}</span>
      <div className="flex flex-wrap gap-1.5">{children}</div>
    </div>
  );
}

function Pill({
  active,
  onClick,
  children,
  title,
}: {
  active: boolean;
  onClick: () => void;
  children: ReactNode;
  title?: string;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      title={title}
      className={cn(
        "h-8 rounded-full border px-3 text-[11px] font-medium transition-colors",
        active
          ? "border-primary/30 bg-primary/10 text-primary"
          : "border-border text-muted-foreground hover:bg-muted/50",
      )}
    >
      {children}
    </button>
  );
}

function SwitchRow({
  id,
  label,
  description,
  checked,
  onCheckedChange,
}: {
  id: string;
  label: string;
  description: string;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
}) {
  return (
    <div className="flex items-start justify-between gap-4 rounded-lg border border-border/60 px-3.5 py-3">
      <div>
        <label htmlFor={id} className="cursor-pointer text-xs font-medium">
          {label}
        </label>
        <p className="mt-0.5 text-[11px] text-muted-foreground">{description}</p>
      </div>
      <Switch id={id} checked={checked} onCheckedChange={onCheckedChange} label={label} />
    </div>
  );
}
