/**
 * SolarTermDetail — 节气详情展开区
 *
 * 功能：
 * 1. 手风琴展开动画（max-height transition）
 * 2. 左栏：节气名称（书法字体）、物候三候（带 SVG 图标动画）
 * 3. 右栏：习俗标签云、时令活动卡片、关联非遗项目（可点击跳转）
 * 4. 底部：节气诗词（打字机动画呈现）
 *
 * 数据：三候、诗词映射表在组件内定义
 */

"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import type { SolarTerm } from "@/lib/data/solar-terms";

// ── 物候三候数据 ──

/** 三候数据映射表 */
const PHENOLOGY_MAP: Record<string, [string, string, string]> = {
  xiaohan: ["一候雁北乡", "二候鹊始巢", "三候雉始雊"],
  dahan: ["一候鸡始乳", "二候征鸟厉疾", "三候水泽腹坚"],
  lichun: ["一候东风解冻", "二候蛰虫始振", "三候鱼陟负冰"],
  yushui: ["一候獭祭鱼", "二候候雁北", "三候草木萌动"],
  jingzhe: ["一候桃始华", "二候仓庚鸣", "三候鹰化为鸠"],
  chunfen: ["一候玄鸟至", "二候雷乃发声", "三候始电"],
  qingming: ["一候桐始华", "二候田鼠化为鴽", "三候虹始见"],
  guyu: ["一候萍始生", "二候鸣鸠拂其羽", "三候戴胜降于桑"],
  lixia: ["一候蝼蝈鸣", "二候蚯蚓出", "三候王瓜生"],
  xiaoman: ["一候苦菜秀", "二候靡草死", "三候麦秋至"],
  mangzhong: ["一候螳螂生", "二候鵙始鸣", "三候反舌无声"],
  xiazhi: ["一候鹿角解", "二候蝉始鸣", "三候半夏生"],
  xiaoshu: ["一候温风至", "二候蟋蟀居宇", "三候鹰始鸷"],
  dashu: ["一候腐草为萤", "二候土润溽暑", "三候大雨时行"],
  liqiu: ["一候凉风至", "二候白露生", "三候寒蝉鸣"],
  chushu: ["一候鹰乃祭鸟", "二候天地始肃", "三候禾乃登"],
  bailu: ["一候鸿雁来", "二候玄鸟归", "三候群鸟养羞"],
  qiufen: ["一候雷始收声", "二候蛰虫坯户", "三候水始涸"],
  hanlu: ["一候鸿雁来宾", "二候雀入大水为蛤", "三候菊有黄华"],
  shuangjiang: ["一候豺乃祭兽", "二候草木黄落", "三候蛰虫咸俯"],
  lidong: ["一候水始冰", "二候地始冻", "三候雉入大水为蜃"],
  xiaoxue: ["一候虹藏不见", "二候天气上升地气下降", "三候闭塞而成冬"],
  daxue: ["一候鹖鴠不鸣", "二候虎始交", "三候荔挺出"],
  dongzhi: ["一候蚯蚓结", "二候麋角解", "三候水泉动"],
};

// ── 节气诗词数据 ──

/** 诗词数据映射表：节气 ID → { title, author, content } */
const POETRY_MAP: Record<string, { title: string; author: string; content: string }> = {
  xiaohan: { title: "小寒食舟中作", author: "杜甫", content: "佳辰强饮食犹寒，隐几萧条戴鹖冠。春水船如天上坐，老年花似雾中看。" },
  dahan: { title: "大寒吟", author: "邵雍", content: "旧雪未及消，新雪又拥户。阶前冻银床，檐头冰钟乳。" },
  lichun: { title: "立春", author: "杜甫", content: "春日春盘细生菜，忽忆两京梅发时。盘出高门行白玉，菜传纤手送青丝。" },
  yushui: { title: "春夜喜雨", author: "杜甫", content: "好雨知时节，当春乃发生。随风潜入夜，润物细无声。" },
  jingzhe: { title: "观田家", author: "韦应物", content: "微雨众卉新，一雷惊蛰始。田家几日闲，耕种从此起。" },
  chunfen: { title: "春分日", author: "徐铉", content: "仲春初四日，春色正中分。绿野徘徊月，晴天断续云。" },
  qingming: { title: "清明", author: "杜牧", content: "清明时节雨纷纷，路上行人欲断魂。借问酒家何处有，牧童遥指杏花村。" },
  guyu: { title: "谷雨", author: "朱槔", content: "天点纷林际，虚檐写梦中。明朝知谷雨，无策禁花风。" },
  lixia: { title: "山亭夏日", author: "高骈", content: "绿树阴浓夏日长，楼台倒影入池塘。水晶帘动微风起，满架蔷薇一院香。" },
  xiaoman: { title: "晨征", author: "巩丰", content: "静观群动亦劳哉，岂独吾为旅食催。鸡唱未圆天已晓，蛙鸣初罢雨还来。" },
  mangzhong: { title: "时雨", author: "陆游", content: "时雨及芒种，四野皆插秧。家家麦饭美，处处菱歌长。" },
  xiazhi: { title: "夏至避暑北池", author: "韦应物", content: "昼晷已云极，宵漏自此长。绿筠尚含粉，圆荷始散芳。" },
  xiaoshu: { title: "纳凉", author: "秦观", content: "携扙来追柳外凉，画桥南畔倚胡床。月明船笛参差起，风定池莲自在香。" },
  dashu: { title: "大暑", author: "曾几", content: "赤日几时过，清风无处寻。经书聊枕籍，瓜李漫浮沉。" },
  liqiu: { title: "立秋", author: "刘翰", content: "乳鸦啼散玉屏空，一枕新凉一扇风。睡起秋声无觅处，满阶梧桐月明中。" },
  chushu: { title: "处暑后风雨", author: "仇远", content: "疾风驱急雨，残暑扫除空。因识炎凉态，都来顷刻中。" },
  bailu: { title: "蒹葭", author: "诗经", content: "蒹葭苍苍，白露为霜。所谓伊人，在水一方。" },
  qiufen: { title: "晚晴", author: "杜甫", content: "返照斜初彻，浮云薄未归。江虹明远饮，峡雨落馀飞。" },
  hanlu: { title: "池上", author: "白居易", content: "袅袅凉风动，凄凄寒露零。兰衰花始白，荷破叶犹青。" },
  shuangjiang: { title: "秋怀", author: "元稹", content: "霜降山水清，王屋十月时。石泉碧漾漾，岩树红离离。" },
  lidong: { title: "立冬", author: "李白", content: "冻笔新诗懒写，寒炉美酒时温。醉看墨花月白，恍疑雪满前村。" },
  xiaoxue: { title: "小雪", author: "戴叔伦", content: "花雪随风不厌看，更多还肯失林峦。愁人正在书窗下，一片飞来一片寒。" },
  daxue: { title: "江雪", author: "柳宗元", content: "千山鸟飞绝，万径人踪灭。孤舟蓑笠翁，独钓寒江雪。" },
  dongzhi: { title: "邯郸冬至夜", author: "白居易", content: "邯郸驿里逢冬至，抱膝灯前影伴身。想得家中夜深坐，还应说着远行人。" },
};

// ── 组件 Props ──

interface SolarTermDetailProps {
  term: SolarTerm;
  heritageItems: { id: string; title: string }[];
}

// ── 三候 SVG 图标组件 ──

/** 三候序号图标 */
function PhenologyIcon({ index, color }: { index: number; color: string }) {
  return (
    <svg
      width="28"
      height="28"
      viewBox="0 0 28 28"
      fill="none"
      className="shrink-0"
    >
      <circle
        cx="14"
        cy="14"
        r="12"
        stroke={color}
        strokeWidth="1.5"
        fill={`${color}10`}
      />
      <text
        x="14"
        y="19"
        textAnchor="middle"
        fontSize="14"
        fontWeight="600"
        fill={color}
        fontFamily="serif"
      >
        {index + 1}
      </text>
    </svg>
  );
}

// ── 打字机效果 Hook ──

function useTypewriter(text: string, speed: number = 60, deps: unknown[] = []) {
  const [displayed, setDisplayed] = useState("");

  useEffect(() => {
    setDisplayed("");
    let index = 0;
    const timer = setInterval(() => {
      if (index < text.length) {
        setDisplayed(text.slice(0, index + 1));
        index++;
      } else {
        clearInterval(timer);
      }
    }, speed);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  return displayed;
}

// ── 主组件 ──

export default function SolarTermDetail({
  term,
  heritageItems,
}: SolarTermDetailProps) {
  const [expanded, setExpanded] = useState(true);
  const contentRef = useRef<HTMLDivElement>(null);

  // 获取三候数据
  const phenology = PHENOLOGY_MAP[term.id] ?? ["一候待补充", "二候待补充", "三候待补充"];

  // 获取诗词数据
  const poetry = POETRY_MAP[term.id];

  // 诗词打字机效果
  const typedPoetry = useTypewriter(poetry?.content ?? "", 60, [term.id]);

  return (
    <div className="overflow-hidden rounded-2xl bg-white shadow-[0_8px_32px_rgba(24,18,14,0.06)]">
      {/* 顶部色条 */}
      <div className="h-1.5 w-full" style={{ backgroundColor: term.color }} />

      {/* 头部（可点击展开/折叠） */}
      <button
        type="button"
        onClick={() => setExpanded(!expanded)}
        className="flex w-full items-center justify-between px-6 py-5 text-left transition hover:bg-[rgba(24,18,14,0.02)]"
        aria-expanded={expanded}
      >
        <div className="flex items-center gap-4">
          <h2
            className="font-serif text-3xl font-bold"
            style={{ color: term.color }}
          >
            {term.name}
          </h2>
          <div className="hidden sm:block">
            <p className="text-sm text-[#7A6E64]">{term.englishName}</p>
            <p className="text-xs text-[#7A6E64]/70">{term.period}</p>
          </div>
        </div>
        <svg
          width="20"
          height="20"
          viewBox="0 0 20 20"
          fill="none"
          className={`shrink-0 text-[#7A6E64] transition-transform duration-300 ${
            expanded ? "rotate-180" : ""
          }`}
        >
          <path
            d="M5 8l5 5 5-5"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </button>

      {/* 展开内容（手风琴动画） */}
      <div
        ref={contentRef}
        className="transition-all duration-500 ease-in-out"
        style={{
          maxHeight: expanded ? "2000px" : "0px",
          opacity: expanded ? 1 : 0,
          overflow: "hidden",
        }}
      >
        <div className="border-t border-[rgba(24,18,14,0.06)] px-6 py-6">
          {/* 节气简介 */}
          <p className="mb-6 text-sm leading-7 text-[#3D352E]">{term.summary}</p>

          {/* 两栏布局 */}
          <div className="grid gap-8 md:grid-cols-2">
            {/* 左栏：物候三候 */}
            <div>
              <h3 className="mb-4 flex items-center gap-2 text-sm font-semibold text-[#18120E]">
                <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                  <path
                    d="M8 1l2 5h5l-4 3 1.5 5L8 11l-4.5 3L5 9 1 6h5l2-5z"
                    fill={term.color}
                    fillOpacity="0.2"
                    stroke={term.color}
                    strokeWidth="1"
                  />
                </svg>
                物候三候
              </h3>
              <div className="space-y-3">
                {phenology.map((item, index) => (
                  <div
                    key={index}
                    className="flex items-center gap-3 rounded-lg p-2 transition hover:bg-[rgba(24,18,14,0.02)]"
                    style={{
                      animation: `fadeInUp 0.5s ease-out ${index * 0.15}s both`,
                    }}
                  >
                    <PhenologyIcon index={index} color={term.color} />
                    <span className="font-serif text-base text-[#18120E]">
                      {item}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* 右栏：习俗、活动、非遗 */}
            <div className="space-y-6">
              {/* 习俗标签云 */}
              {term.customs.length > 0 && (
                <div>
                  <h3 className="mb-3 text-sm font-semibold text-[#18120E]">
                    时令习俗
                  </h3>
                  <div className="flex flex-wrap gap-2">
                    {term.customs.map((custom) => (
                      <span
                        key={custom}
                        className="cursor-default rounded-full px-3 py-1.5 text-sm font-medium transition-transform duration-200 hover:scale-110"
                        style={{
                          backgroundColor: `${term.color}12`,
                          color: term.color,
                        }}
                      >
                        {custom}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* 时令活动卡片 */}
              {term.activities.length > 0 && (
                <div>
                  <h3 className="mb-3 text-sm font-semibold text-[#18120E]">
                    时令活动
                  </h3>
                  <div className="grid gap-2">
                    {term.activities.map((activity) => (
                      <div
                        key={activity}
                        className="flex items-center gap-2 rounded-lg border border-[rgba(24,18,14,0.06)] bg-[#F9F5EF]/50 px-3 py-2.5"
                      >
                        <span
                          className="inline-block h-1.5 w-1.5 shrink-0 rounded-full"
                          style={{ backgroundColor: term.color }}
                        />
                        <span className="text-sm text-[#3D352E]">{activity}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* 关联非遗项目 */}
              {heritageItems.length > 0 && (
                <div>
                  <h3 className="mb-3 text-sm font-semibold text-[#18120E]">
                    关联非遗项目
                  </h3>
                  <div className="space-y-2">
                    {heritageItems.map((item) => (
                      <Link
                        key={item.id}
                        href={`/heritagelibrary?id=${item.id}`}
                        className="flex items-center justify-between rounded-lg border border-[rgba(24,18,14,0.06)] bg-white px-3 py-2.5 transition hover:border-[var(--border)] hover:shadow-sm"
                      >
                        <span className="text-sm font-medium text-[#18120E]">
                          {item.title}
                        </span>
                        <svg
                          width="14"
                          height="14"
                          viewBox="0 0 14 14"
                          fill="none"
                          className="shrink-0 text-[#7A6E64]"
                        >
                          <path
                            d="M3 7h8m0 0L7 3m4 4L7 11"
                            stroke="currentColor"
                            strokeWidth="1.5"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        </svg>
                      </Link>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* 底部：节气诗词 */}
          {poetry && (
            <div
              className="mt-8 rounded-xl p-6"
              style={{
                background: `linear-gradient(135deg, ${term.color}08 0%, ${term.color}03 100%)`,
                border: `1px solid ${term.color}20`,
              }}
            >
              <div className="mb-3 flex items-center gap-2">
                <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
                  <path
                    d="M3 4h12M3 9h12M3 14h8"
                    stroke={term.color}
                    strokeWidth="1.5"
                    strokeLinecap="round"
                  />
                </svg>
                <span className="font-serif text-base font-semibold text-[#18120E]">
                  《{poetry.title}》
                </span>
                <span className="text-sm text-[#7A6E64]">· {poetry.author}</span>
              </div>
              <p className="font-serif text-lg leading-9 text-[#3D352E]">
                {typedPoetry}
                {typedPoetry.length < poetry.content.length && (
                  <span className="inline-block w-0.5 animate-pulse bg-[#7A6E64]">
                    &nbsp;
                  </span>
                )}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
