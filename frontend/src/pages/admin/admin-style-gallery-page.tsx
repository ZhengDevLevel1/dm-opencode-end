import { useState } from "react";
import { Eye, Flower2, Mail, Quote } from "lucide-react";
import { FloristNote } from "@/components/domain/florist-note";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { FLORIST_NOTE_STYLE_COUNT, FLORIST_NOTE_STYLE_NAMES } from "@/lib/florist-note-styles";
import { GREETING_QUOTES } from "@/lib/greeting-quotes";

const SAMPLE_PRODUCT_NAME = "春日来信";
const SAMPLE_PRODUCT_DESCRIPTION =
  "愿这束花替我把春天送到你身边，愿每一次相见都有花香相伴。";

export function AdminStyleGalleryPage() {
  const [tab, setTab] = useState("notes");

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">内容样式库</h1>
          <p className="mt-1 max-w-3xl text-xs leading-relaxed text-muted-foreground">
            集中查看花艺师手记的 {FLORIST_NOTE_STYLE_COUNT} 种随机展示样式，以及免费手写贺卡的{" "}
            {GREETING_QUOTES.length} 条祝福文案。当前页只读，不提供新增、修改或删除入口。
          </p>
        </div>
        <span className="motion-badge-in inline-flex items-center gap-1.5 rounded-full border border-border/70 bg-muted/30 px-3 py-1.5 text-[0.6875rem] text-muted-foreground">
          <Eye className="h-3.5 w-3.5" /> 只读展示
        </span>
      </div>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          <TabsTrigger value="notes">
            <Flower2 className="mr-1.5 h-3.5 w-3.5" /> 花艺师手记 · {FLORIST_NOTE_STYLE_COUNT}
          </TabsTrigger>
          <TabsTrigger value="quotes">
            <Mail className="mr-1.5 h-3.5 w-3.5" /> 贺卡文案 · {GREETING_QUOTES.length}
          </TabsTrigger>
        </TabsList>

        <TabsContent value="notes" className="mt-4">
          <section className="rounded-2xl border border-border/60 bg-muted/20 p-4 sm:p-5">
            <div className="flex flex-wrap items-end justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold">花艺师手记 · 随机样式</h2>
                <p className="mt-1 text-[0.6875rem] leading-relaxed text-muted-foreground">
                  商品详情页每次进入会随机展示其中一种；以下为全部 {FLORIST_NOTE_STYLE_COUNT} 种固定预览，跟随当前外观设置渲染。
                </p>
              </div>
              <span className="text-[0.625rem] uppercase tracking-[0.24em] text-muted-foreground">
                Read-only preview
              </span>
            </div>

            <div className="stagger-list mt-4 grid gap-5 xl:grid-cols-2">
              {FLORIST_NOTE_STYLE_NAMES.map((name, index) => (
                <article
                  key={name}
                  className="motion-hover-lift rounded-2xl border border-border/50 bg-background/60 p-3"
                >
                  <div className="mb-3 flex items-center justify-between gap-3 px-1">
                    <div className="flex items-center gap-2">
                      <span className="font-display text-[0.6875rem] tracking-[0.18em] text-primary/70 tabular">
                        {String(index + 1).padStart(2, "0")}
                      </span>
                      <h3 className="text-xs font-medium">{name}</h3>
                    </div>
                    <span className="text-[0.625rem] text-muted-foreground">样式 {index + 1}</span>
                  </div>
                  <FloristNote
                    variant={index}
                    productName={SAMPLE_PRODUCT_NAME}
                    description={SAMPLE_PRODUCT_DESCRIPTION}
                  />
                </article>
              ))}
            </div>
          </section>
        </TabsContent>

        <TabsContent value="quotes" className="mt-4">
          <section className="motion-reveal rounded-2xl border border-border/60 bg-muted/20 p-4 sm:p-5">
            <div className="flex flex-wrap items-end justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold">免费手写贺卡 · 祝福文案</h2>
                <p className="mt-1 text-[0.6875rem] leading-relaxed text-muted-foreground">
                  结算页「免费手写贺卡」的推荐句子池，共 {GREETING_QUOTES.length} 条。客户可自行选用或改写。
                </p>
              </div>
              <span className="text-[0.625rem] uppercase tracking-[0.24em] text-muted-foreground">
                Copy collection
              </span>
            </div>

            <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {GREETING_QUOTES.map((quote, index) => (
                <article
                  key={quote}
                  className="motion-hover-lift relative overflow-hidden rounded-xl border border-border/60 bg-card p-4"
                >
                  <Quote className="absolute right-3 top-3 h-5 w-5 text-primary/15" />
                  <p className="text-[0.625rem] uppercase tracking-[0.22em] text-muted-foreground tabular">
                    No. {String(index + 1).padStart(2, "0")}
                  </p>
                  <p className="mt-3 font-display text-[0.8125rem] leading-6 text-foreground/90">{quote}</p>
                  <div className="mt-3 flex items-center gap-1.5 text-[0.625rem] text-muted-foreground">
                    <span className="h-px w-4 bg-flower-rose/40" />
                    免费手写贺卡
                  </div>
                </article>
              ))}
            </div>
          </section>
        </TabsContent>
      </Tabs>
    </div>
  );
}
