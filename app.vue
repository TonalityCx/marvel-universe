<script setup lang="ts">
import { ArrowUpRight, Clapperboard, Compass, Film, House, UserRound } from 'lucide-vue-next'

const archive = useArchive()
const nav = [
  { to: '/', label: '首页', icon: House },
  { to: '/movies', label: '电影', icon: Film },
  { to: '/series', label: '剧集', icon: Clapperboard },
  { to: '/guide', label: '观影指南', icon: Compass },
  { to: '/me', label: '我的宇宙', icon: UserRound },
]
useHead({ titleTemplate: title => title ? title + ' · 漫威宇宙档案馆' : '漫威宇宙档案馆' })
</script>

<template>
  <div class="site" :class="{ dim: archive.settings?.theme === 'dim' }">
    <a href="#main" class="skip">跳到主要内容</a>
    <header class="site-header">
      <div class="shell header-inner">
        <NuxtLink to="/" class="brand" aria-label="漫威宇宙档案馆首页">
          <span class="brand-mark">MARVEL</span>
          <span class="brand-name">漫威宇宙档案馆</span>
        </NuxtLink>
        <nav class="desktop-nav" aria-label="主导航">
          <NuxtLink v-for="item in nav.slice(0,4)" :key="item.to" :to="item.to">{{ item.label }}</NuxtLink>
        </nav>
        <NuxtLink class="account-link" to="/me"><UserRound :size="17" /> <span>我的宇宙</span></NuxtLink>
      </div>
    </header>
    <main id="main"><NuxtPage /></main>
    <footer class="site-footer">
      <div class="shell footer-inner">
        <span>漫威宇宙档案馆<span class="foot-divider"> / </span>非官方粉丝项目</span>
        <span>海报版权归原权利人所有 · <a href="https://www.themoviedb.org/" target="_blank" rel="noopener">TMDB <ArrowUpRight :size="13" /></a></span>
      </div>
    </footer>
    <nav class="mobile-nav" aria-label="移动导航">
      <NuxtLink v-for="item in nav" :key="item.to" :to="item.to"><component :is="item.icon" :size="20" /><span>{{ item.label }}</span></NuxtLink>
    </nav>
    <p v-if="archive.storageError" class="global-alert" role="alert">{{ archive.storageError }}</p>
    <div v-if="archive.guestOffer.length && $route.path !== '/me' && !archive.recovery" class="global-alert">
      检测到访客记录。 <NuxtLink to="/me">查看合并选项</NuxtLink>
    </div>
  </div>
</template>
