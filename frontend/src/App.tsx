import { AnimatePresence, MotionConfig, motion } from 'motion/react'
import { lazy, Suspense, useLayoutEffect } from 'react'
import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { AuthEntryGuard } from '@/auth/AuthEntryGuard'
import { ProtectedRoute } from '@/auth/ProtectedRoute'
import { AssistantProvider, AssistantWidget } from '@/components/assistant/AssistantWidget'
import { LandingPage } from '@/pages/LandingPage'
import { StandaloneThemeHeader } from '@/theme/ThemeToggle'

// 첫 화면 밖의 화면은 각 경로에 접근할 때 불러온다.
// 설정 조합 자동 비교(spec 007)도 전략 화면에서 넘어올 때 불러온다.
const ParamSearchPage = lazy(() =>
  import('@/pages/ParamSearchPage').then((module) => ({
    default: module.ParamSearchPage,
  })),
)

const MarketFlowPage = lazy(() =>
  import('@/pages/MarketFlowPage').then((module) => ({
    default: module.MarketFlowPage,
  })),
)
const RegimeSearchPage = lazy(() =>
  import('@/pages/RegimeSearchPage').then((module) => ({
    default: module.RegimeSearchPage,
  })),
)

// 011 시장 흐름 경로의 진입 화면이다. 사례를 확인한 뒤 002로 넘긴다(011 진입 계약 §2).
const RegimeLinkStartPage = lazy(() =>
  import('@/pages/RegimeLinkStartPage').then((module) => ({
    default: module.RegimeLinkStartPage,
  })),
)

// 011 사례 연결 결과 화면. 공개 토큰으로 열리므로 보호 경로 밖에 둔다(FR-025).
const RegimeLinkPage = lazy(() =>
  import('@/pages/RegimeLinkPage').then((module) => ({
    default: module.RegimeLinkPage,
  })),
)

const SignupPage = lazy(() =>
  import('@/pages/SignupPage').then((module) => ({
    default: module.SignupPage,
  })),
)

const LoginPage = lazy(() =>
  import('@/pages/LoginPage').then((module) => ({
    default: module.LoginPage,
  })),
)

const SocialSignupPage = lazy(() =>
  import('@/pages/SocialSignupPage').then((module) => ({
    default: module.SocialSignupPage,
  })),
)
const SocialVerifyEmailPage = lazy(() =>
  import('@/pages/SocialVerifyEmailPage').then((module) => ({
    default: module.SocialVerifyEmailPage,
  })),
)
const SocialLinkPage = lazy(() =>
  import('@/pages/SocialLinkPage').then((module) => ({
    default: module.SocialLinkPage,
  })),
)
const SocialEmailRequiredPage = lazy(() =>
  import('@/pages/SocialEmailRequiredPage').then((module) => ({
    default: module.SocialEmailRequiredPage,
  })),
)
const SocialAlreadyLinkedPage = lazy(() =>
  import('@/pages/SocialAlreadyLinkedPage').then((module) => ({
    default: module.SocialAlreadyLinkedPage,
  })),
)
const MyRecordsPage = lazy(() =>
  import('@/pages/MyRecordsPage').then((module) => ({
    default: module.MyRecordsPage,
  })),
)

const AccountProfilePage = lazy(() =>
  import('@/pages/AccountProfilePage').then((module) => ({
    default: module.AccountProfilePage,
  })),
)

const AccountProfilePreviewPage = import.meta.env.DEV
  ? lazy(() =>
      import('@/pages/AccountProfilePreviewPage').then((module) => ({
        default: module.AccountProfilePreviewPage,
      })),
    )
  : null

// 013 배우기. 글의 예시는 002 `/diagnosis/sectors`로 넘어간다.
const LearningListPage = lazy(() =>
  import('@/pages/LearningListPage').then((module) => ({
    default: module.LearningListPage,
  })),
)

const LearningMePage = lazy(() =>
  import('@/pages/LearningMePage').then((module) => ({
    default: module.LearningMePage,
  })),
)

const LearningArticlePage = lazy(() =>
  import('@/pages/LearningArticlePage').then((module) => ({
    default: module.LearningArticlePage,
  })),
)

// 013 배우기 관리. 운영자는 주소로 들어오며 `AppHeader`에 메뉴를 두지 않는다(US5 시나리오 1).
const AdminLearningListPage = lazy(() =>
  import('@/pages/AdminLearningListPage').then((module) => ({
    default: module.AdminLearningListPage,
  })),
)

const AdminLearningEditPage = lazy(() =>
  import('@/pages/AdminLearningEditPage').then((module) => ({
    default: module.AdminLearningEditPage,
  })),
)

// 전략 진단의 첫 단계다. 섹터 목록을 받아 보이는 화면이며 접근 시점에 불러온다.
const SectorSelectionPage = lazy(() =>
  import('@/pages/SectorSelectionPage').then((module) => ({
    default: module.SectorSelectionPage,
  })),
)

// 전략 진단의 두 번째 단계다(spec 003). 흐름은 002 섹터·비중(`/diagnosis/sectors`) → 003 전략
// 선택(`/strategy`) → 004 분석 / 007 설정 조합 자동 비교(`/param-search`)이며, 앞 단계의 선택은
// 같은 탭의 `sessionStorage`로 이어받는다.
const StrategySettingsPage = lazy(() =>
  import('@/pages/StrategySettingsPage').then((module) => ({
    default: module.StrategySettingsPage,
  })),
)

// 결과 화면(spec 005)이다. 공개 토큰만 있으면 로그인 없이 연다.
const ResultPage = lazy(() =>
  import('@/pages/ResultPage').then((module) => ({
    default: module.ResultPage,
  })),
)

/** 현재 경로에 맞는 페이지를 전환 애니메이션과 함께 렌더링한다. */
function AnimatedRoutes() {
  const location = useLocation()

  // 페이지 경로가 바뀌면 이전 화면의 스크롤 위치를 이어받지 않도록 최상단으로 이동한다.
  useLayoutEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' })
  }, [location.pathname])

  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.div
        key={location.pathname}
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -6 }}
        transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
      >
        <Suspense fallback={<div role="status" aria-label="페이지를 불러오는 중" />}>
          <Routes location={location}>
            <Route path="/" element={<LandingPage />} />
            <Route path="/market-flow" element={<MarketFlowPage />} />
            <Route path="/regime-search" element={<RegimeSearchPage />} />
            <Route
              path="/regime-link"
              element={
                <>
                  <StandaloneThemeHeader />
                  <RegimeLinkPage />
                </>
              }
            />
            {/*
              011 진입은 로그인을 요구하지만 `ProtectedRoute`로 감싸지 않는다. 011 경로에는 익명이
              볼 수 있는 자리가 있어 경로 전체를 막을 수 없고, 복귀 위치 저장은 `useLoginRedirect`가
              014와 같은 방식으로 한다(FR-025).
            */}
            <Route path="/regime-link/start" element={<RegimeLinkStartPage />} />
            <Route path="/home" element={<Navigate to="/market-flow" replace />} />
            <Route path="/param-search" element={<ParamSearchPage />} />
            {/* 배우기는 로그인 없이 연다. 진단의 전제가 아니다(013 FR-011·FR-012). */}
            <Route path="/learn" element={<LearningListPage />} />
            {/* '나의 학습'(013 FR-020). 글 주소(`/learn/:articleId`)보다 먼저 둔다. 글 식별자 `me`는 쓰지 않는다. */}
            <Route path="/learn/me" element={<LearningMePage />} />
            <Route path="/learn/:articleId" element={<LearningArticlePage />} />
            {/* 첫 화면의 '전략 진단하기'가 닿는 자리다. 준비 중 화면을 대신한다. */}
            <Route path="/diagnosis/sectors" element={<SectorSelectionPage />} />
            {/* 섹터·비중을 마친 뒤 전략을 고르는 자리다. 앞 단계를 마치지 않았으면 되돌린다. */}
            <Route path="/strategy" element={<StrategySettingsPage />} />
            {/* 결과 주소는 받은 사람 누구나 연다. 보호 경로 밖에 둔다(005 FR-019). */}
            <Route path="/results/:token" element={<ResultPage />} />
            <Route
              path="/records/*"
              element={
                <ProtectedRoute>
                  <MyRecordsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/account/profile"
              element={
                <ProtectedRoute recoveryTitle="회원정보를 잠시 숨겼습니다.">
                  <AccountProfilePage />
                </ProtectedRoute>
              }
            />
            {AccountProfilePreviewPage ? (
              <Route path="/dev/account-profile" element={<AccountProfilePreviewPage />} />
            ) : null}
            {/* 관리 화면은 로그인이 전제다. 권한 판정은 서버가 하고 화면은 200일 때만 그린다. */}
            <Route
              path="/admin/learning"
              element={
                <ProtectedRoute>
                  <StandaloneThemeHeader />
                  <AdminLearningListPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/learning/:articleId"
              element={
                <ProtectedRoute>
                  <StandaloneThemeHeader />
                  <AdminLearningEditPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/signup"
              element={
                <AuthEntryGuard>
                  <SignupPage />
                </AuthEntryGuard>
              }
            />
            <Route
              path="/login"
              element={
                <AuthEntryGuard>
                  <LoginPage />
                </AuthEntryGuard>
              }
            />
            {/*
              소셜 로그인 뒤 화면(spec 014 US6·US7). 기존 계정 로그인은 서버가 시작할 때 받은 자리로 바로 보내므로
              여기 화면이 없다. 가입·연결·안내 화면은 끝나 로그인 상태가 되는 순간 가드가 원래 자리로 보낸다.
            */}
            <Route
              path="/signup/social"
              element={
                <AuthEntryGuard>
                  <SocialSignupPage />
                </AuthEntryGuard>
              }
            />
            <Route
              path="/auth/social/verify-email"
              element={
                <AuthEntryGuard>
                  <SocialVerifyEmailPage />
                </AuthEntryGuard>
              }
            />
            <Route
              path="/auth/social/link"
              element={
                <AuthEntryGuard>
                  <SocialLinkPage />
                </AuthEntryGuard>
              }
            />
            <Route
              path="/auth/social/email-required"
              element={
                <AuthEntryGuard>
                  <SocialEmailRequiredPage />
                </AuthEntryGuard>
              }
            />
            <Route
              path="/auth/social/already-linked"
              element={
                <AuthEntryGuard>
                  <SocialAlreadyLinkedPage />
                </AuthEntryGuard>
              }
            />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </motion.div>
    </AnimatePresence>
  )
}

/** 전역 모션 접근성 설정을 적용하고 애플리케이션 라우트를 구성한다. */
function App() {
  return (
    <MotionConfig reducedMotion="user">
      {/* 화면 맥락 도우미(spec 015)는 라우트 전환 바깥에 한 번만 있다. 페이지가 맥락을 등록하면 버튼이 보인다. */}
      <AssistantProvider>
        <AnimatedRoutes />
        <AssistantWidget />
      </AssistantProvider>
    </MotionConfig>
  )
}

export default App
