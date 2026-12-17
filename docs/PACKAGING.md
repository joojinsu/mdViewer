# mdViewer 크로스플랫폼 패키징 가이드

이 문서는 **mdViewer**를 Windows, Linux (WSL2/네이티브), macOS용 설치 패키지 및 배포 파일로 빌드하는 방법을 정리합니다.

---

## 1. Windows 로컬 패키징 (`NSIS .exe` · `MSI .msi` · `Portable .zip`)

Windows 환경에서는 루트의 패키징 스크립트를 통해 설치 마법사 2종과 무설치 포터블 ZIP을 한 번에 생성합니다.

### 사전 요구사항
- Node.js 20+, Rust stable (`x86_64-pc-windows-msvc`)
- Visual Studio 2022 Build Tools (C++ MSVC + Windows SDK)
- WebView2 런타임 (NSIS/MSI 설치 시 `downloadBootstrapper`가 미설치 PC에 자동 설치)

### 실행 방법
```powershell
npm run package:win
```
또는 직접 실행:
```powershell
powershell -ExecutionPolicy Bypass -File scripts/package-win.ps1
```

### 생성 산출물 (`release/windows/`, Git 제외)
- `mdViewer_0.1.0_x64-setup.exe` — NSIS 설치 파일 (한국어/영어 지원, 현재 사용자/전체 사용자 선택 `both`, `.md` 파일 연결 포함)
- `mdViewer_0.1.0_x64_en-US.msi` — WiX Windows Installer 패키지
- `mdViewer-0.1.0-win-x64-portable.zip` — 무설치 실행용 ZIP (`mdviewer.exe` + `README.md`)
- `SHA256SUMS.txt` — 모든 산출물의 SHA-256 체크섬

---

## 2. Linux (WSL2 Ubuntu / 네이티브 Linux) 로컬 패키징 (`.deb` · `.AppImage`)

WSL2에 Ubuntu가 설치되어 있거나 네이티브 Ubuntu/Debian 환경인 경우 [package-linux.sh](../scripts/package-linux.sh)를 사용해 `.deb` 및 `.AppImage`를 빌드할 수 있습니다.

### 1) WSL2 Ubuntu 초기 준비 (Windows에서 최초 1회)
```powershell
wsl --install -d Ubuntu
```

### 2) Ubuntu 내부 시스템 의존성 설치
```bash
sudo apt-get update
sudo apt-get install -y build-essential curl wget file rsync \
  libwebkit2gtk-4.1-dev libayatana-appindicator3-dev librsvg2-dev patchelf libxdo-dev libssl-dev

# (참고: 구버전 Ubuntu 22.04에서는 libappindicator3-dev 또는 libayatana-appindicator3-dev 모두 사용 가능하며, Ubuntu 24.04 이상에서는 libayatana-appindicator3-dev를 사용합니다.)
# Node.js 22 & Rust stable 설치 (미설치 시)
curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh
```

### 3) Linux 패키지 빌드 실행
WSL2에서 `/mnt/c/...` 경로 직접 빌드보다 ext4 캐시에서 빌드하는 `--wsl-fast` 옵션을 권장합니다.
```bash
cd /mnt/c/projects_ai/mdViewer
bash scripts/package-linux.sh --wsl-fast
```

### 생성 산출물 (`release/linux/`, Git 제외)
- `mdViewer_0.1.0_amd64.deb` — Debian/Ubuntu 설치 패키지
- `mdViewer_0.1.0_amd64.AppImage` — 배포판 무관 단일 실행 AppImage
- `SHA256SUMS.txt` — SHA-256 체크섬

---

## 3. macOS (`.dmg` / `.app`) 및 3대 OS 자동 패키징 (GitHub Actions)

macOS `.dmg` 번들은 Apple SDK/hdiutil 제약상 macOS 환경이 필요합니다. 저장소에 포함된 [ci-release.yml](../.github/workflows/ci-release.yml) 워크플로를 통해 Windows · macOS (Universal: Apple Silicon + Intel) · Linux 패키지를 자동 빌드할 수 있습니다.

- **태그 푸시 빌드**: `git tag v0.1.0 && git push origin v0.1.0`
- **수동 실행**: GitHub 저장소 → **Actions** → **CI & Cross-Platform Release** → **Run workflow**

---

## 4. 코드 서명 안내

- 현재 로컬 패키지는 **미서명(unsigned)** 상태로 빌드됩니다.
- Windows SmartScreen 또는 macOS Gatekeeper 경고를 없애고 정식 배포하려면 `tauri.conf.json`의 `bundle.windows`(`certificateThumbprint`, `timestampUrl`) 및 Apple Developer 공증 환경 변수를 연결해야 합니다.

---

## 5. 검증 결과 (Windows 로컬 패키징)

`powershell -ExecutionPolicy Bypass -File scripts/package-win.ps1` 실행 후 `release/windows/`에 생성 및 검증된 산출물:

| 파일명 | 크기 | SHA-256 |
| :--- | :--- | :--- |
| `mdViewer_0.1.1_x64-setup.exe` | 4,938,173 bytes (4.71 MiB) | `4a412f1e10dd675b74538c0cbd23118811363866886c81bf43c063e0cf52b4f8` |
| `mdViewer_0.1.1_x64_en-US.msi` | 6,209,536 bytes (5.92 MiB) | `68887744845ac048bf6852a1821391a6bb8c94023e34064f51737a62f71f6629` |
| `mdViewer-0.1.1-win-x64-portable.zip` | 5,790,240 bytes (5.52 MiB) | `0ca48bde7798fd0b4b12efbc83db69c653eaf7c2596dd9c6fee6a10f2c7011e7` |
| `SHA256SUMS.txt` | 490 bytes | `release/windows/` 내 설치 파일·ZIP 체크섬 |
