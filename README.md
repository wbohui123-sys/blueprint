# Blueprint 2.0

[简体中文](README.zh-CN.md)

Blueprint is a visual multi-agent plugin for DeepSeek Harness (DSH). Describe a goal, assign work to nodes, and use one canvas to follow progress, step in, and open the results.

## Install

1. Install [DeepSeek Harness Desktop](https://www.deepseek.com/download/) for Windows or an Apple silicon Mac, then configure a model in DSH.
2. In DSH, open **Plugins → Add plugin** and enter `@wbohui123/blueprint@2.0.4`.
3. Select **Blueprint** at the bottom of the DSH sidebar. Restart DSH if the entry has yet to appear.

The plugin is available on npm and npmmirror. To install from a local file, download the bundled `.tgz` from the [Blueprint 2.0 release](https://github.com/wbohui123-sys/blueprint/releases/tag/v2.0.4) and enter its full path in **Add plugin**. The same plugin archive works with DSH on Windows and macOS. The plugin has been checked with DSH 0.2.2-rc.5.

## First run

Enter your goal on the home screen and click **↑**. Select a node on the canvas to see its replies in **Chat** or find its outputs in **Files**. Use the book icon beside the small **B** in the top bar to reopen the three-page **User guide**.

## Source and feedback

- The plugin source is in [blueprint/](blueprint/).
- For feedback, use [GitHub Issues](https://github.com/wbohui123-sys/blueprint/issues).

[AGPL-3.0](LICENSE)
