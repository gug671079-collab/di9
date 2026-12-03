"use strict";

window.CloudQuestions = [
  {
    text: "明天上午结题汇报，方案没做好，你会",
    options: ["通宵，我不需要睡眠", "熬夜做一下，做不完就睡觉", "直接大睡，早上起来再说"]
  },
  {
    text: "一群人聚在一起时，你通常更愿意怎么聊？",
    options: ["加入大家的谈话", "两种都可以", "找熟悉的人单独聊"]
  },
  {
    text: "我做设计作业的时候的工作曲线是",
    options: ["把每周该做的事情安排好，稳步推进", "有空就做一下，反正ddl之前做完就行", "ddl当天新建文件夹"],
    optionImages: ["assets/quiz-curve-a.webp", "assets/quiz-curve-b.webp", "assets/quiz-curve-c.webp"],
    optionLayout: "charts"
  },
  {
    text: "白天时间允许的话，我有睡午觉或补觉的习惯",
    options: ["不同意", "中立", "同意"]
  },
  {
    text: "和很多人待在一起，你通常感觉怎样？",
    options: ["更有精神", "没什么特别的感觉", "常常觉得耗精力"]
  },
  {
    text: "过去一周你使用AI处理文件或辅助设计的频率",
    options: ["从不", "偶尔", "经常"]
  },
  {
    text: "相比于单人作业，我更喜欢小组作业",
    options: ["同意", "中立", "不同意"]
  },
  {
    text: "作为一个设计师，你觉得哪种描述最符合你的技能树",
    options: ["多种技能都略知一二", "在两到三种领域里精通", "对一种方法已经达到了炉火纯青！"]
  },
  {
    text: "假设有一天，你被限制了所有AI工具的使用，你的学习和生活会受到多大程度的影响",
    options: ["翻天覆地", "逆水行舟", "波澜不惊"]
  },
  {
    text: "如果你每周清醒的时间是一个玻璃杯，你在设创待的时间是水的体积",
    options: ["<20%，稀客", "50%左右，课挺多的", ">70%，设创原住民"],
    optionImages: ["assets/quiz-cup-a.webp", "assets/quiz-cup-b.webp", "assets/quiz-cup-c.webp"]
  },
  {
    text: "非遗是指非物质文化遗产，即各族人民世代相传并视为其文化遗产组成部分的各种传统文化表现形式。你可以脱口而出几种非遗？",
    options: ["完全没听说过，和我有关系吗", "1-2种", "大于等于3种"]
  },
  {
    text: "在做汇报的时候，你最讨厌在哪里进行？",
    options: ["专教", "鱼缸", "暗房"]
  },
  {
    text: "哪一项可以最好地描述电源和你的关系",
    options: ["阳光和植物", "咖啡和面包", "鱼和自行车"]
  },
  {
    text: "暗房报告厅的讲座还有十分钟才开始，你一个人过来，坐哪儿？",
    options: ["A", "B", "C"],
    stemImage: "assets/quiz-seats.webp"
  }
];

// The last question changes fastest in the public result table.
window.matchCloud = function (answers) {
  const questions = window.CloudQuestions;
  if (!Array.isArray(answers) || answers.length !== questions.length) return null;

  let index = 0;
  for (let i = 0; i < questions.length; i++) {
    const choice = answers[i];
    const count = questions[i].options.length;
    if (!Number.isInteger(choice) || choice < 0 || choice >= count) return null;
    index = index * count + choice;
  }
  const result = window.CloudOutcomes?.[index];
  return result === undefined ? null : Number(result);
};
