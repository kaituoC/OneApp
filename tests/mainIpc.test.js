import {beforeAll,afterAll,it,expect,vi} from 'vitest'
import { mkdtempSync, rmSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import {pathToFileURL} from 'node:url'
const state=vi.hoisted(()=>({handlers:{},windows:[],save:vi.fn(),write:vi.fn(),clipboard:{writeText:vi.fn(),writeImage:vi.fn()},stat:vi.fn(()=>({isFile:()=>true})),loadFail:false,printFail:false,data:{},fileAccess:{grantFile:vi.fn(),grantDirectory:vi.fn(),requireAccess:vi.fn(p=>p),canAccess:vi.fn(()=>true)}}))
vi.mock('electron-store',()=>({default:class{constructor({defaults}){state.data={...defaults}}get(k){return state.data[k]}set(k,v){
  if (typeof k === 'object') {
    Object.assign(state.data,k)
    state.lastSettingsPatch = k
  } else state.data[k]=v
}get store(){return state.data}}}))
vi.mock('fs',async importOriginal=>({...await importOriginal(),default:{existsSync:()=>false,statSync:state.stat,accessSync:vi.fn(),constants:{R_OK:4},writeFileSync:state.write,readFileSync:()=>'',promises:{readdir:async()=>[]}}}))
vi.mock('../electron/fileAccess.js',()=>({createFileAccess:()=>state.fileAccess}))
vi.mock('../electron/agentWorkshop/ipc.js',()=>({registerAgentWorkshopIpc:()=>({isActive:()=>false})}))
vi.mock('electron',()=>{
 class Window{
  constructor(options){this.options=options;this.events={};this.destroyed=false;this.webContents={mainFrame:{url:''},on:vi.fn(),once:vi.fn(),send:vi.fn(),setWindowOpenHandler:vi.fn(),session:{setPermissionRequestHandler:vi.fn()},printToPDF:vi.fn(async()=>{if(state.printFail)throw Error('print failed');return new Uint8Array([1])})};state.windows.push(this)}
  on(k,f){this.events[k]=f}isDestroyed(){return this.destroyed}isFullScreen(){return false}isMaximized(){return false}getNormalBounds(){return {x:1,y:1,width:1200,height:800}}maximize(){}show(){}close(){this.destroy()}destroy(){this.destroyed=true}
  async loadURL(url){this.webContents.mainFrame.url=url;if(state.loadFail)throw Error('load failed')}
  async loadFile(file){this.webContents.mainFrame.url=pathToFileURL(file).href}
  static fromWebContents(){return state.windows[0]}
 }
 return {app:{getPath:()=>state.root,setName:vi.fn(),isPackaged:false,getVersion:()=> 'test',whenReady:()=>Promise.resolve(),on:vi.fn(),quit:vi.fn(),dock:{setIcon:vi.fn()}},BrowserWindow:Window,ipcMain:{handle:(key,fn)=>{state.handlers[key]=fn}},dialog:{showSaveDialog:state.save,showMessageBox:vi.fn(),showOpenDialog:vi.fn()},clipboard:state.clipboard,nativeImage:{createFromPath:vi.fn(),createFromBuffer:vi.fn(()=>({isEmpty:()=>false,getSize:()=>({width:1,height:1})}))},nativeTheme:{shouldUseDarkColors:false,on:vi.fn()},screen:{getAllDisplays:()=>[{workArea:{x:0,y:0,width:1440,height:900}}]},shell:{openExternal:vi.fn()},Menu:{buildFromTemplate:()=>({getMenuItemById:()=>({enabled:true})}),setApplicationMenu:vi.fn()}}
})
afterAll(()=>{if(state.root)rmSync(state.root,{recursive:true,force:true})})
beforeAll(async()=>{state.root=mkdtempSync(path.join(os.tmpdir(),'oneapp-main-'));await import('../electron/main.js');await Promise.resolve()})
const event=()=>({sender:state.windows[0].webContents,senderFrame:state.windows[0].webContents.mainFrame})
it('导航通过独立 IPC 读写目录并仅按已保存入口 ID 打开链接', async () => {
 const {shell}=await import('electron')
 const handlers=state.handlers
 const site={id:'site',name:'示例',url:'http://work.example.org',group:'工作',children:[]}
 await handlers['portal:read'](event())
 const saved=await handlers['portal:save'](event(),{sites:[site],favorites:[],version:1})
 expect(await handlers['portal:read'](event())).toEqual(saved)
 expect(()=>handlers['portal:read']({})).toThrow()
 await expect(handlers['portal:save'](event(),{sites:[],version:2})).rejects.toThrow()
 await expect(handlers['portal:open'](event(),'http://example.org')).rejects.toThrow()
 await handlers['portal:open'](event(),'site')
 expect(shell.openExternal).toHaveBeenCalledWith('http://work.example.org/')
 expect(()=>handlers['open-external'](event(),site.url)).toThrow()
})
it('网页查询只允许来自应用主窗口，拒绝错误参数并交给指定引擎', async () => {
  const { shell } = await import('electron')
  const search = state.handlers['portal:search']
  expect(() => search({}, 'google', 'query')).toThrow()
  expect(() => search(event(), 'bing', {})).toThrow()
  await expect(search(event(), 'other', 'query')).rejects.toThrow()
  expect(await search(event(), 'bing', 'x'.repeat(8193))).toMatchObject({ success: false, error: expect.stringContaining('过长') })
  await search(event(), 'bing', 'C++')
  expect(shell.openExternal).toHaveBeenLastCalledWith('https://www.bing.com/search?q=C%2B%2B')
})
it('生产页面 IPC 拒绝错误来源和非法参数，无写入',async()=>{
 const write=state.handlers['write-file'];expect(()=>write({...event(),sender:{}},'/tmp/a','data')).toThrow('请求来源')
 expect(()=>write(event(),'relative','data')).toThrow('请求来源');expect(state.write).not.toHaveBeenCalled()
 expect(()=>state.handlers['set-store'](event(),{unknown:'secret'})).toThrow('参数')
})
it('系统保存面板和最近入口都返回真实路径，避免缓存稿身份别名',async()=>{
 state.save.mockResolvedValueOnce({canceled:false,filePath:'/alias/a.md'})
 state.fileAccess.grantFile.mockReturnValueOnce('/real/a.md')
 expect((await state.handlers['show-save-dialog'](event(),{defaultPath:'a.md'})).filePath).toBe('/real/a.md')
 state.fileAccess.requireAccess.mockReturnValueOnce('/real/a.md')
 expect((await state.handlers['authorize-recent'](event(),'/alias/a.md')).filePath).toBe('/real/a.md')
})
it('PDF 取消不创建窗口，失败 finally 清理，成功仍禁脚本和资源越界',async()=>{
 const handler=state.handlers['export-pdf'],main=state.windows[0]
 state.save.mockResolvedValueOnce({canceled:true});const count=state.windows.length
 expect((await handler(event(),'<h1>内容</h1>','a.pdf')).canceled).toBe(true);expect(state.windows).toHaveLength(count)
 state.save.mockResolvedValue({canceled:false,filePath:'/tmp/a.pdf'})
 state.loadFail=true;expect((await handler(event(),'<h1>内容</h1>','a.pdf')).success).toBe(false);expect(state.windows.at(-1).destroyed).toBe(true)
 state.loadFail=false;state.printFail=true;expect((await handler(event(),'<h1>内容</h1>','a.pdf')).success).toBe(false);expect(state.windows.at(-1).destroyed).toBe(true)
 state.printFail=false;expect((await handler(event(),'<script>evil()</script>','a.pdf')).success).toBe(true)
 const pdf=state.windows.at(-1);expect(pdf.options.webPreferences).toMatchObject({javascript:false,sandbox:true,nodeIntegration:false});expect(pdf.options.webPreferences.preload).toBeUndefined();expect(pdf.destroyed).toBe(true);expect(main.destroyed).toBe(false)
 expect(decodeURIComponent(pdf.webContents.mainFrame.url)).toContain("default-src 'none'")
})
it('最近文件不存在时明确失败，不诱导重新选择其他文件',async()=>{
 state.stat.mockImplementationOnce(()=>{throw Object.assign(new Error('missing'),{code:'ENOENT'})})
 const result=await state.handlers['authorize-recent'](event(),'/tmp/missing.md')
 expect(result).toMatchObject({success:false,error:expect.stringContaining('文件不存在')})
})

it('复制接口拒绝错误 sender、子 frame 和页面来源，拒绝非法内容且保持窄接口',()=>{
 const text=state.handlers['clipboard-write-text'],png=state.handlers['clipboard-write-png']
 state.clipboard.writeText.mockClear();state.clipboard.writeImage.mockClear()
 for(const bad of [{...event(),sender:{}},{...event(),senderFrame:{url:event().senderFrame.url}},{...event(),senderFrame:{url:'https://example.com'}}]){
   expect(()=>text(bad,'test')).toThrow('请求来源')
   expect(()=>png(bad,'data:image/png;base64,AAAA')).toThrow('请求来源')
 }
 expect(text(event(),123).success).toBe(false)
 expect(png(event(),'https://example.com/a.png').success).toBe(false)
 const frame=event().senderFrame,originalURL=frame.url
 try {
   frame.url='https://example.com'
   expect(()=>text(event(),'test')).toThrow('请求来源')
   expect(()=>png(event(),'data:image/png;base64,AAAA')).toThrow('请求来源')
 } finally {frame.url=originalURL}
 expect(state.clipboard.writeText).not.toHaveBeenCalled();expect(state.clipboard.writeImage).not.toHaveBeenCalled()
 expect(text(event(),'中文\n完整结果')).toEqual({success:true})
 expect(state.clipboard.writeText).toHaveBeenCalledWith('中文\n完整结果')
 expect(Object.keys(state.handlers).filter(k=>k.startsWith('clipboard-')).sort()).toEqual(['clipboard-write-png','clipboard-write-text'])
 const policy=state.windows[0].webContents.session.setPermissionRequestHandler.mock.calls[0][0]
 const callback=vi.fn();policy(event().sender,'clipboard-read',callback);expect(callback).toHaveBeenCalledWith(false)
})

it('批量保存偏好，跳过未变化字段及重复写入', () => {
  const save = state.handlers['set-store']
  save(event(), { theme: 'light', fontSize: 18, workDir: '' })
  expect(state.lastSettingsPatch).toEqual({ theme: 'light', fontSize: 18 })
  const saved = state.lastSettingsPatch
  save(event(), { theme: 'light', fontSize: 18 })
  expect(state.lastSettingsPatch).toBe(saved)
})

it('导航选择目录只能用系统面板和一次性确认，不能改通用路径权限或直接写配置', async () => {
  const { dialog } = await import('electron')
  const handlers = state.handlers
  expect(() => handlers['portal:storage']({})).toThrow()
  expect(() => handlers['portal:choose-folder'](event(), '/tmp/other')).toThrow()
  expect(() => handlers['set-store'](event(), { portalFolder:'/tmp' })).toThrow()
  expect(() => handlers['portal:switch-folder'](event(), '/tmp')).toThrow()
  await handlers['portal:read'](event())
  await handlers['portal:storage'](event())
  await expect(handlers['portal:restore'](event(), '../outside')).rejects.toThrow()
  state.fileAccess.grantDirectory.mockClear()
  dialog.showOpenDialog.mockResolvedValueOnce({ canceled:true })
  expect(await handlers['portal:choose-folder'](event(), false)).toBeNull()
  const dir = mkdtempSync(path.join(state.root, 'sync-'))
  dialog.showOpenDialog.mockResolvedValueOnce({ canceled:false, filePaths:[dir] })
  const choice = await handlers['portal:choose-folder'](event(), false)
  expect(choice.mode).toBe('copy')
  await handlers['portal:switch-folder'](event(), choice.token)
  await expect(handlers['portal:switch-folder'](event(), choice.token)).rejects.toThrow()
  const { folder } = await handlers['portal:storage'](event())
  state.save.mockResolvedValueOnce({ canceled:false, filePath:'/alias/bookmarks.json' })
  state.fileAccess.grantFile.mockReturnValueOnce(path.join(folder, 'bookmarks.json'))
  await expect(handlers['show-save-dialog'](event(), {})).rejects.toThrow('不能覆盖导航数据')
  expect(state.fileAccess.grantDirectory).not.toHaveBeenCalled()
  expect(handlers['get-store'](event())).not.toHaveProperty('portalFolder')
})
