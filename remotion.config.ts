import { Config } from '@remotion/cli/config'

Config.setEntryPoint('./remotion/index.ts')
Config.setPublicDir('./remotion/public')
Config.setVideoImageFormat('png')
Config.setCrf(16)
Config.setOverwriteOutput(true)
