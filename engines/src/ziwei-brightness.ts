// Brightness (temple .. fallen) of the 14 main stars by palace branch, starting at Yin.
// Data from iztro (https://github.com/SylarLong/iztro), MIT License, Copyright (c) 2023 All Contributors.
// See engines/THIRD-PARTY-NOTICES.md.

export const BRIGHTNESS_FROM_YIN: Record<string, (string | null)[]> = {
  ziwei: ["prosperous","prosperous","gaining","prosperous","temple","temple","prosperous","prosperous","gaining","prosperous","neutral","temple"],
  tianji: ["gaining","prosperous","favourable","neutral","temple","fallen","gaining","prosperous","favourable","neutral","temple","fallen"],
  taiyang: ["prosperous","temple","prosperous","prosperous","prosperous","gaining","gaining","neutral","weak","fallen","fallen","weak"],
  wuqu: ["gaining","favourable","temple","neutral","prosperous","temple","gaining","favourable","temple","neutral","prosperous","temple"],
  tiantong: ["favourable","neutral","neutral","temple","fallen","weak","prosperous","neutral","neutral","temple","prosperous","weak"],
  lianzhen: ["temple","neutral","favourable","fallen","neutral","favourable","temple","neutral","favourable","fallen","neutral","favourable"],
  tianfu: ["temple","gaining","temple","gaining","prosperous","temple","gaining","prosperous","temple","gaining","temple","temple"],
  taiyin: ["prosperous","fallen","fallen","fallen","weak","weak","favourable","prosperous","prosperous","temple","temple","temple"],
  tanlang: ["neutral","favourable","temple","fallen","prosperous","temple","neutral","favourable","temple","fallen","prosperous","temple"],
  jumen: ["temple","temple","fallen","prosperous","prosperous","weak","temple","temple","fallen","prosperous","prosperous","weak"],
  tianxiang: ["temple","fallen","gaining","gaining","temple","gaining","temple","fallen","gaining","gaining","temple","temple"],
  tianliang: ["temple","temple","temple","fallen","temple","prosperous","fallen","gaining","temple","fallen","temple","prosperous"],
  qisha: ["temple","prosperous","temple","neutral","prosperous","temple","temple","prosperous","temple","neutral","prosperous","temple"],
  pojun: ["gaining","fallen","prosperous","neutral","temple","prosperous","gaining","fallen","prosperous","neutral","temple","prosperous"],
};
