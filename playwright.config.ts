import { defineConfig } from 'playwright/test';

export default defineConfig({
    testDir: './tests',
    workers: 1,
    use: {
        baseURL: 'http://127.0.0.1:4300',
        browserName: 'chromium',
        trace: 'retain-on-failure',
    },
    webServer: {
        command: `npm start -- --host 127.0.0.1 --port 4300 --configuration ${process.env.E2E_CONFIGURATION ?? 'development'}`,
        url: 'http://127.0.0.1:4300',
        reuseExistingServer: false,
    },
});
