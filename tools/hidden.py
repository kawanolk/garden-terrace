# 見えない別のデスクトップを作り、その中で命令を動かす。使っている人の画面にも、本物のマウスやキーボードにも触れない。終わったら、そこで動いた物を全部止める。
# 使い方: python tools/hidden.py <秒> <命令…>      窓のあるアプリの確認に使う(tools/app.mjs)
import ctypes as C, ctypes.wintypes as W, sys, subprocess, os
k=C.WinDLL('kernel32',use_last_error=True); u=C.WinDLL('user32',use_last_error=True)
class SI(C.Structure): _fields_=[('cb',W.DWORD),('r',W.LPWSTR),('desk',W.LPWSTR),('title',W.LPWSTR),('x',W.DWORD),('y',W.DWORD),('xs',W.DWORD),('ys',W.DWORD),('xc',W.DWORD),('yc',W.DWORD),('fill',W.DWORD),('flags',W.DWORD),('show',W.WORD),('cb2',W.WORD),('r2',C.c_void_p),('i',W.HANDLE),('o',W.HANDLE),('e',W.HANDLE)]
class PI(C.Structure): _fields_=[('p',W.HANDLE),('t',W.HANDLE),('pid',W.DWORD),('tid',W.DWORD)]
class BL(C.Structure): _fields_=[('a',C.c_int64),('b',C.c_int64),('flags',W.DWORD),('c',C.c_size_t),('d',C.c_size_t),('n',W.DWORD),('aff',C.c_size_t),('pr',W.DWORD),('sc',W.DWORD)]
class EL(C.Structure): _fields_=[('b',BL),('io',C.c_uint64*6),('m',C.c_size_t*4)]
u.CreateDesktopW.restype=W.HANDLE; u.CreateDesktopW.argtypes=[W.LPCWSTR,C.c_void_p,C.c_void_p,W.DWORD,W.DWORD,C.c_void_p]
k.CreateJobObjectW.restype=W.HANDLE; k.CreateJobObjectW.argtypes=[C.c_void_p,W.LPCWSTR]; k.SetInformationJobObject.argtypes=[W.HANDLE,C.c_int,C.c_void_p,W.DWORD]; k.AssignProcessToJobObject.argtypes=[W.HANDLE,W.HANDLE]
k.GetStdHandle.restype=W.HANDLE; k.ResumeThread.argtypes=[W.HANDLE]; k.WaitForSingleObject.argtypes=[W.HANDLE,W.DWORD]; k.GetExitCodeProcess.argtypes=[W.HANDLE,C.POINTER(W.DWORD)]; k.SetHandleInformation.argtypes=[W.HANDLE,W.DWORD,W.DWORD]
name='garden-test-%d'%os.getpid(); d=u.CreateDesktopW(name,None,None,0,0x10000000,None)
if not d: sys.exit('デスクトップを作れない %d'%C.get_last_error())
j=k.CreateJobObjectW(None,None); e=EL(); e.b.flags=0x2000; k.SetInformationJobObject(j,9,C.byref(e),C.sizeof(e))
s=SI(); s.cb=C.sizeof(s); s.desk='WinSta0\\'+name; s.flags=0x100; s.i=k.GetStdHandle(-10); s.o=k.GetStdHandle(-11); s.e=k.GetStdHandle(-12)
for h in (s.i,s.o,s.e): k.SetHandleInformation(h,1,1)
p=PI(); cmd=C.create_unicode_buffer(subprocess.list2cmdline(sys.argv[2:]))
if not k.CreateProcessW(None,cmd,None,None,True,0x4|0x08000000,None,None,C.byref(s),C.byref(p)): sys.exit('動かせない %d'%C.get_last_error())
k.AssignProcessToJobObject(j,p.p); k.ResumeThread(p.t); r=k.WaitForSingleObject(p.p,int(float(sys.argv[1])*1000)); c=W.DWORD(); k.GetExitCodeProcess(p.p,C.byref(c)); print('時間切れ' if r else '終わり %d'%c.value); k.TerminateJobObject(j,1)
