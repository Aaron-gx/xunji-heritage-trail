/**
 * 用户出题页面 - UGC 表单 + 地图标注坐标
 *
 * 功能：允许用户提交新的非遗题目，包括非遗名称、分类、省份、城市、
 * 地图坐标标注、难度、提示和文化背景等字段。提交后题目进入审核队列。
 * 使用动态导入 ClickMap 避免 SSR 时加载地图库（Leaflet 等依赖浏览器 API）。
 */

"use client";

import { FormEvent, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import Navbar from "@/components/layout/navbar";
import { provinces } from "@/lib/data/provinces";

/**
 * 动态导入地图点击组件，关闭 SSR 以避免在服务端渲染 Leaflet 时报错
 * （Leaflet 依赖 window/document 等浏览器 API）
 */
const ClickMap = dynamic(() => import("@/components/map/clickmap"), { ssr: false });

/** 非遗分类选项，覆盖平台题库的主要类别 */
const categories = ["传统工艺", "戏曲", "民俗节庆", "传统美术", "表演艺术", "建筑", "饮食"];

/**
 * 提交成功后的返回数据结构
 * - id: 题目唯一标识
 * - status: 审核状态（如 "pending"）
 * - detailUrl / playUrl: 提交成功后跳转的链接
 * - message: 服务端返回的提示信息
 */
type SubmitResult = {
  id: string;
  status: string;
  detailUrl: string;
  playUrl: string;
  message: string;
};

/**
 * 出题表单页面组件
 *
 * 整体流程：用户填写非遗信息 -> 在地图上点击标注正确坐标 -> 提交到后端 API
 * 坐标通过两种方式获取：地图点击自动填入（ref 直接操作 DOM）或手动输入。
 * 提交成功后展示结果卡片，提供"查看题目"和"去答题"快捷入口。
 */
export default function CreateQuestionPage() {
  /** 提交状态提示文本，成功/失败信息都会显示 */
  const [status, setStatus] = useState("");
  /** 提交成功后返回的数据，用于展示结果卡片 */
  const [result, setResult] = useState<SubmitResult | null>(null);
  /** 防止重复提交：提交按钮在请求进行中时禁用 */
  const [isSubmitting, setIsSubmitting] = useState(false);
  /** 地图上选中的坐标点，同时驱动地图标记和输入框值 */
  const [selectedPoint, setSelectedPoint] = useState<{ lat: number; lng: number } | null>(null);
  /** 直接操作 DOM 来同步坐标值到输入框，避免受控组件的额外渲染 */
  const latInputRef = useRef<HTMLInputElement>(null);
  const lngInputRef = useRef<HTMLInputElement>(null);

  /**
   * 处理地图点击回调
   * 当用户在地图上点击时，将坐标同步到 state（用于地图标记）和 input（通过 ref 直接赋值）。
   * 使用 ref 而非受控模式是因为地图回调频率高，直接操作 DOM 性能更好。
   */
  const handleMapSelect = (point: { lat: number; lng: number }) => {
    setSelectedPoint(point);
    if (latInputRef.current) latInputRef.current.value = point.lat.toFixed(6);
    if (lngInputRef.current) lngInputRef.current.value = point.lng.toFixed(6);
  };

  /**
   * 表单提交处理函数
   * 1. 阻止默认表单行为
   * 2. 收集表单数据并通过 FormData API 读取
   * 3. 通过 provinceCode 查找完整的省份信息（名称、大区等）
   * 4. 发送 POST 请求到后端 API 创建题目
   * 5. 根据响应更新 UI：成功则清空表单，失败则显示错误信息
   */
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setIsSubmitting(true);
    setStatus("");
    setResult(null);

    const form = new FormData(event.currentTarget);
    // 根据用户选择的省份 code 查找对应的省份对象，获取 name 和 region
    const province = provinces.find((item) => item.code === form.get("provinceCode")) ?? provinces[0];

    const response = await fetch("/api/questions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: form.get("title"),
        heritageName: form.get("heritageName"),
        category: form.get("category"),
        difficulty: Number(form.get("difficulty")),
        province: province.name,
        provinceCode: province.code,
        region: province.region,
        city: form.get("city"),
        correctLat: Number(form.get("correctLat")),
        correctLng: Number(form.get("correctLng")),
        hint: form.get("hint"),
        cultureContent: form.get("cultureContent"),
      }),
    });

    const payload = await response.json();
    setIsSubmitting(false);
    // 根据 HTTP 状态码判断成功/失败，显示对应提示
    setStatus(response.ok ? payload.data.message : payload.error?.message ?? "提交失败");
    setResult(response.ok ? payload.data : null);
    if (response.ok) {
      // 提交成功后重置表单和地图选点状态，方便用户继续出题
      event.currentTarget.reset();
      setSelectedPoint(null);
    }
  };

  return (
    <div className="app-shell">
      <Navbar />
      <main className="app-main max-w-5xl">
        <section className="app-page-head">
          <h1 className="app-title">贡献你的家乡非遗线索</h1>
        </section>

        {/* 出题表单：使用 CSS Grid 布局，桌面端两列排列，地图和文化背景横跨两列 */}
        <form onSubmit={submit} className="app-card grid gap-6 lg:grid-cols-2">
          <label className="lg:col-span-2">
            <span className="mb-2 block text-sm font-medium text-[#18120E]">题目描述</span>
            <input name="title" required className="app-input w-full" placeholder="这项非遗最可能来自哪里？" />
          </label>

          <label>
            <span className="mb-2 block text-sm font-medium text-[#18120E]">非遗名称</span>
            <input name="heritageName" required className="app-input w-full" placeholder="如：苗绣、醒狮、徽墨" />
          </label>

          <label>
            <span className="mb-2 block text-sm font-medium text-[#18120E]">分类</span>
            <select name="category" className="app-input w-full">
              {categories.map((category) => <option key={category}>{category}</option>)}
            </select>
          </label>

          <label>
            <span className="mb-2 block text-sm font-medium text-[#18120E]">省份</span>
            <select name="provinceCode" className="app-input w-full">
              {provinces.map((province) => <option key={province.code} value={province.code}>{province.name}</option>)}
            </select>
          </label>

          <label>
            <span className="mb-2 block text-sm font-medium text-[#18120E]">城市/地区</span>
            <input name="city" required className="app-input w-full" placeholder="如：黔东南、景德镇" />
          </label>

          {/* 地图区域：占据整行（lg:col-span-2），用户在地图上点击即可自动填入坐标 */}
          <div className="lg:col-span-2">
            <span className="mb-2 block text-sm font-medium text-[#18120E]">在地图上点击选择位置</span>
            <p className="mb-2 text-xs text-[#7A6E64]">点击地图自动填入经纬度，或手动输入坐标</p>
            <div className="h-[300px] overflow-hidden rounded-lg border border-[rgba(24,18,14,0.1)]">
              <ClickMap
                selected={selectedPoint}
                onSelect={handleMapSelect}
                heightClass="h-[300px]"
                showHint={true}
              />
            </div>
          </div>

          <label>
            <span className="mb-2 block text-sm font-medium text-[#18120E]">纬度</span>
            <input
              ref={latInputRef}
              name="correctLat"
              required
              type="number"
              step="0.000001"
              className="app-input w-full"
              placeholder="29.2688"
            />
          </label>

          <label>
            <span className="mb-2 block text-sm font-medium text-[#18120E]">经度</span>
            <input
              ref={lngInputRef}
              name="correctLng"
              required
              type="number"
              step="0.000001"
              className="app-input w-full"
              placeholder="117.1784"
            />
          </label>

          {/* 难度选择：1-3 分，影响玩家答题时的计时和分值权重 */}
          <label>
            <span className="mb-2 block text-sm font-medium text-[#18120E]">难度</span>
            <select name="difficulty" className="app-input w-full">
              <option value="1">简单</option>
              <option value="2">普通</option>
              <option value="3">困难</option>
            </select>
          </label>

          <label>
            <span className="mb-2 block text-sm font-medium text-[#18120E]">提示</span>
            <input name="hint" className="app-input w-full" placeholder="给玩家一个不会直接泄底的线索" />
          </label>

          <label className="lg:col-span-2">
            <span className="mb-2 block text-sm font-medium text-[#18120E]">文化背景</span>
            <textarea name="cultureContent" required rows={6} className="app-input w-full" placeholder="介绍这项非遗的历史、地域和文化价值。" />
          </label>

          <div className="flex items-center gap-4 lg:col-span-2">
            <button disabled={isSubmitting} className="app-primary disabled:opacity-50">{isSubmitting ? "提交中..." : "提交题目"}</button>
            {status ? <span className="text-sm text-[#C07B1A]">{status}</span> : null}
          </div>

          {/* 提交成功后的结果卡片：提供查看题目、去答题、查看出题记录的快捷入口 */}
          {result ? (
            <div className="rounded-lg border border-[#1A6B5A]/20 bg-[#E3EDE9] p-4 lg:col-span-2">
              <p className="mb-3 text-sm font-semibold text-[#1A6B5A]">题目已保存并加入题库。</p>
              <div className="flex flex-wrap gap-3">
                <Link href={result.detailUrl} className="app-primary">
                  查看题目
                </Link>
                <Link href={result.playUrl} className="app-secondary">
                  去答题
                </Link>
                <Link href="/profile" className="app-secondary">
                  查看我的出题
                </Link>
              </div>
            </div>
          ) : null}
        </form>
      </main>
    </div>
  );
}
