import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { AnimatePresence, LayoutGroup, motion, useReducedMotion } from "framer-motion";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { AlertCircle, Check, CheckCircle2, LogIn, Mail } from "lucide-react";
import { useAuthStore } from "@/stores/auth";
import { useThemeStore } from "@/stores/theme";
import { ApiError, getErrorMessage } from "@/lib/api-client";
import { ERROR_CODES } from "@/lib/error-codes";
import { defaultLandingFor } from "@/lib/permissions";
import { handleFormFieldNavigation } from "@/lib/form-navigation";
import { getRememberedUsername, setRememberedUsername } from "@/lib/storage";
import { toast } from "@/stores/toast";
import { cn } from "@/lib/cn";
import { DURATION, EASE_OUT_SOFT, SPRING_LAYOUT } from "@/lib/motion";
import { AuthLayout } from "./auth-layout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { EmailCodeField } from "@/components/domain/email-code-field";
import { useBloomTransition } from "@/components/domain/bloom-transition";

const passwordSchema = z.object({
  username: z.string().min(1, "请输入用户名"),
  password: z.string().min(1, "请输入密码"),
  remember: z.boolean(),
});

const emailSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, "请输入邮箱")
    .refine((value) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value), "邮箱格式不正确"),
  code: z
    .string()
    .trim()
    .regex(/^\d{6}$/, "请输入 6 位数字验证码"),
});

type PasswordValues = z.infer<typeof passwordSchema>;
type EmailValues = z.infer<typeof emailSchema>;
type LoginMode = "password" | "email";

const LOGIN_MODES: { value: LoginMode; label: string; icon: typeof LogIn }[] = [
  { value: "password", label: "密码登录", icon: LogIn },
  { value: "email", label: "邮箱验证码", icon: Mail },
];

function safeRedirect(redirect: string | null, role?: string): string {
  if (redirect && redirect.startsWith("/") && !redirect.startsWith("//")) return redirect;
  return defaultLandingFor(role as "CUSTOMER" | "STAFF" | "ADMIN" | undefined);
}

export function LoginPage() {
  const navigate = useNavigate();
  const bloom = useBloomTransition();
  const manualLoginRef = useRef(false);
  const [searchParams] = useSearchParams();
  const login = useAuthStore((state) => state.login);
  const loginByEmail = useAuthStore((state) => state.loginByEmail);
  const user = useAuthStore((state) => state.user);
  const [banner] = useState(
    searchParams.get("registered") === "1" ? "注册成功，请登录。" : "",
  );
  const [formError, setFormError] = useState("");
  const [mode, setMode] = useState<LoginMode>("password");
  const reduceMotionSetting = useThemeStore((state) => state.reduceMotion);
  const prefersReducedMotion = useReducedMotion();
  const reduceMotion = Boolean(reduceMotionSetting || prefersReducedMotion);

  const passwordForm = useForm<PasswordValues>({
    resolver: zodResolver(passwordSchema),
    defaultValues: {
      username: getRememberedUsername(),
      password: "",
      remember: Boolean(getRememberedUsername()),
    },
  });

  const emailForm = useForm<EmailValues>({
    resolver: zodResolver(emailSchema),
    defaultValues: {
      email: "",
      code: "",
    },
  });

  useEffect(() => {
    // 主动登录时由「花开」转场负责跳转，避免刚登录就瞬间切走页面。
    if (user && !manualLoginRef.current) {
      navigate(safeRedirect(searchParams.get("redirect"), user.role), { replace: true });
    }
  }, [user, navigate, searchParams]);

  const finishLogin = (result: Awaited<ReturnType<typeof login>>) => {
    manualLoginRef.current = true;
    toast.success("欢迎回来", `${result.user.nickname || result.user.username}，花礼正在等你。`);
    const destination = safeRedirect(searchParams.get("redirect"), result.user.role);
    const started = bloom.play({
      run: () => navigate(destination, { replace: true }),
    });
    if (!started) navigate(destination, { replace: true });
  };

  const onPasswordSubmit = async (values: PasswordValues) => {
    setFormError("");
    // 提前标记为主动登录，避免登录态写入后本页的兜底重定向抢在花开动画前跳走。
    manualLoginRef.current = true;
    try {
      const result = await login(values.username, values.password);
      setRememberedUsername(values.remember ? values.username : null);
      finishLogin(result);
    } catch (error) {
      if (error instanceof ApiError) {
        if (error.code === ERROR_CODES.LOGIN_FAILED) {
          passwordForm.setError("password", { message: "用户名或密码错误" });
        } else if (error.code === ERROR_CODES.USER_DISABLED) {
          setFormError("账号已被禁用，请联系客服处理。");
        } else if (error.status === 401) {
          setFormError("用户名或密码错误，请重新输入。");
        } else {
          setFormError(getErrorMessage(error, "登录失败，请稍后重试。"));
        }
      } else {
        setFormError("登录失败，请稍后重试。");
      }
    }
  };

  const onEmailSubmit = async (values: EmailValues) => {
    setFormError("");
    manualLoginRef.current = true;
    try {
      const result = await loginByEmail(values.email.trim(), values.code.trim());
      finishLogin(result);
    } catch (error) {
      if (error instanceof ApiError) {
        if (error.code === ERROR_CODES.EMAIL_CODE_INVALID) {
          emailForm.setError("code", { message: "验证码错误或已过期，请重新获取" });
        } else if (error.code === ERROR_CODES.EMAIL_NOT_REGISTERED) {
          emailForm.setError("email", { message: "该邮箱尚未注册，请先创建账号" });
        } else if (error.code === ERROR_CODES.USER_DISABLED) {
          setFormError("账号已被禁用，请联系客服处理。");
        } else {
          setFormError(getErrorMessage(error, "登录失败，请稍后重试。"));
        }
      } else {
        setFormError("登录失败，请稍后重试。");
      }
    }
  };

  return (
    <AuthLayout
      title="欢迎回来"
      description="登录后继续挑选花礼、查看订单与履约进度。"
      footer={
        <>
          还没有账号？
          <Link to="/register" className="ml-1 font-medium text-primary hover:underline">
            注册用户账号
          </Link>
        </>
      }
    >
      {banner ? (
        <div className="mb-4 flex items-center gap-2 rounded-lg bg-success/10 px-3 py-2 text-xs text-success">
          <CheckCircle2 className="h-4 w-4" />
          {banner}
        </div>
      ) : null}
      {formError ? (
        <div
          role="alert"
          className="mb-4 flex items-start gap-2 rounded-lg bg-destructive/10 px-3 py-2 text-xs text-destructive"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{formError}</span>
        </div>
      ) : null}

      <LayoutGroup id="login-mode-tabs">
        <div
          role="tablist"
          aria-label="登录方式"
          className="mb-5 flex rounded-lg bg-muted/40 p-0.5"
        >
          {LOGIN_MODES.map((item) => {
            const Icon = item.icon;
            const active = mode === item.value;
            return (
              <button
                key={item.value}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  setMode(item.value);
                  setFormError("");
                }}
                className={cn(
                  "relative flex h-8 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-md text-xs font-medium transition-colors",
                  active ? "text-foreground" : "text-muted-foreground hover:text-foreground",
                )}
              >
                {active ? (
                  <motion.span
                    aria-hidden
                    layoutId="login-mode-pill"
                    className="absolute inset-0 rounded-md bg-card shadow-sm"
                    transition={
                      reduceMotion
                        ? { duration: 0 }
                        : SPRING_LAYOUT
                    }
                  />
                ) : null}
                <Icon className="relative z-10 h-3.5 w-3.5" />
                <span className="relative z-10">{item.label}</span>
              </button>
            );
          })}
        </div>
      </LayoutGroup>

      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={mode}
          initial={{ opacity: 0, y: reduceMotion ? 0 : 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: reduceMotion ? 0 : -6 }}
          transition={
            reduceMotion
              ? { duration: 0 }
              : { duration: DURATION.base, ease: EASE_OUT_SOFT }
          }
        >
          {mode === "password" ? (
            <form
              onSubmit={passwordForm.handleSubmit(onPasswordSubmit)}
              onKeyDown={handleFormFieldNavigation}
              className="space-y-4"
              noValidate
            >
              <div className="space-y-1.5">
                <Label htmlFor="username">用户名</Label>
                <Input
                  id="username"
                  autoComplete="username"
                  placeholder="请输入用户名"
                  data-autofocus
                  aria-invalid={Boolean(passwordForm.formState.errors.username)}
                  {...passwordForm.register("username")}
                />
                {passwordForm.formState.errors.username ? (
                  <p className="text-xs text-destructive" role="alert">
                    {passwordForm.formState.errors.username.message}
                  </p>
                ) : null}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="password">密码</Label>
                <Input
                  id="password"
                  type="password"
                  autoComplete="current-password"
                  placeholder="请输入密码"
                  aria-invalid={Boolean(passwordForm.formState.errors.password)}
                  {...passwordForm.register("password")}
                />
                {passwordForm.formState.errors.password ? (
                  <p className="text-xs text-destructive" role="alert">
                    {passwordForm.formState.errors.password.message}
                  </p>
                ) : null}
              </div>
              <label className="flex cursor-pointer items-center gap-2 text-xs text-muted-foreground select-none">
                <span className="relative inline-flex h-4 w-4 shrink-0 items-center justify-center">
                  <input
                    type="checkbox"
                    className="peer h-4 w-4 cursor-pointer appearance-none rounded border border-border bg-background transition-colors checked:border-[var(--primary)] checked:bg-[var(--primary)] focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40 disabled:cursor-not-allowed disabled:opacity-50"
                    {...passwordForm.register("remember")}
                  />
                  <Check
                    aria-hidden
                    strokeWidth={3}
                    className="pointer-events-none absolute h-3 w-3 text-white opacity-0 peer-checked:opacity-100"
                  />
                </span>
                记住用户名（不会保存密码）
              </label>
              <Button
                type="submit"
                className="w-full"
                loading={passwordForm.formState.isSubmitting}
              >
                <LogIn className="h-4 w-4" />
                登录
              </Button>
              <p className="text-center text-[11px] text-muted-foreground">
                演示账号：customer / customer123 · staff / staff123 · admin / admin123
              </p>
            </form>
          ) : (
            <form
              onSubmit={emailForm.handleSubmit(onEmailSubmit)}
              onKeyDown={handleFormFieldNavigation}
              className="space-y-4"
              noValidate
            >
              <div className="space-y-1.5">
                <Label htmlFor="login-email">邮箱</Label>
                <Input
                  id="login-email"
                  type="text"
                  inputMode="email"
                  autoComplete="email"
                  autoCapitalize="none"
                  spellCheck={false}
                  placeholder="请输入注册邮箱"
                  data-autofocus
                  aria-invalid={Boolean(emailForm.formState.errors.email)}
                  {...emailForm.register("email")}
                />
                {emailForm.formState.errors.email ? (
                  <p className="text-xs text-destructive" role="alert">
                    {emailForm.formState.errors.email.message}
                  </p>
                ) : null}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="login-code">验证码</Label>
                <EmailCodeField
                  id="login-code"
                  email={emailForm.watch("email")}
                  scene="LOGIN"
                  registration={emailForm.register("code")}
                  invalid={Boolean(emailForm.formState.errors.code)}
                  onEmailInvalid={() =>
                    emailForm.setError("email", { message: "请先填写正确的邮箱" })
                  }
                  onError={setFormError}
                />
                {emailForm.formState.errors.code ? (
                  <p className="text-xs text-destructive" role="alert">
                    {emailForm.formState.errors.code.message}
                  </p>
                ) : (
                  <p className="text-[11px] text-muted-foreground">
                    验证码 5 分钟内有效，未注册的邮箱请先创建账号。
                  </p>
                )}
              </div>
              <Button
                type="submit"
                className="w-full"
                loading={emailForm.formState.isSubmitting}
              >
                <Mail className="h-4 w-4" />
                验证码登录
              </Button>
            </form>
          )}
        </motion.div>
      </AnimatePresence>
    </AuthLayout>
  );
}
