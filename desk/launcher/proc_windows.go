//go:build windows

package main

import (
	"log"
	"os"
	"os/exec"
	"strconv"
	"syscall"
	"unsafe"
)

const (
	createNewProcessGroup = 0x00000200
	createNoWindow        = 0x08000000
)

// hidden: processo de fundo sem janela de consola.
func hidden(c *exec.Cmd) {
	c.SysProcAttr = &syscall.SysProcAttr{CreationFlags: createNewProcessGroup | createNoWindow, HideWindow: true}
}

// hiddenChild: filho do processo de serviços (sem consola); o killTree apanha-o pela árvore.
func hiddenChild(c *exec.Cmd) { hidden(c) }

// detachedGUI: aplicação gráfica que sobrevive ao launcher.
func detachedGUI(c *exec.Cmd) {
	c.SysProcAttr = &syscall.SysProcAttr{CreationFlags: createNewProcessGroup}
}

// killTree termina o processo e todos os descendentes (supervisor + serviços).
func killTree(pid int) error {
	c := exec.Command("taskkill", "/PID", strconv.Itoa(pid), "/T", "/F")
	hidden(c)
	return c.Run()
}

// startManaged: no Windows os serviços são lançados diretamente pelo launcher (processo do utilizador).
func startManaged() (bool, error) { return false, nil }

// stopManaged: sem tarefa agendada nem serviço do SCM; a paragem é feita pelo killTree do pidfile.
func stopManaged() bool { return false }

type shellExecuteInfo struct {
	cbSize       uint32
	fMask        uint32
	hwnd         uintptr
	lpVerb       *uint16
	lpFile       *uint16
	lpParameters *uint16
	lpDirectory  *uint16
	nShow        int32
	hInstApp     uintptr
	lpIDList     uintptr
	lpClass      *uint16
	hkeyClass    uintptr
	dwHotKey     uint32
	hIcon        uintptr
	hProcess     syscall.Handle
}

// runElevated pede elevação (UAC) pela API padrão ShellExecuteEx "runas" e espera pelo fim do processo.
// Preferido a `powershell Start-Process -Verb RunAs`, padrão muito sinalizado por antivírus.
func runElevated(exe, args string) error {
	verb, _ := syscall.UTF16PtrFromString("runas")
	file, _ := syscall.UTF16PtrFromString(exe)
	params, _ := syscall.UTF16PtrFromString(args)
	info := shellExecuteInfo{fMask: 0x40 /* SEE_MASK_NOCLOSEPROCESS */, lpVerb: verb, lpFile: file, lpParameters: params, nShow: 0}
	info.cbSize = uint32(unsafe.Sizeof(info))
	proc := syscall.NewLazyDLL("shell32.dll").NewProc("ShellExecuteExW")
	if r, _, err := proc.Call(uintptr(unsafe.Pointer(&info))); r == 0 {
		return err // inclui o utilizador ter recusado o UAC
	}
	defer syscall.CloseHandle(info.hProcess)
	_, err := syscall.WaitForSingleObject(info.hProcess, syscall.INFINITE)
	return err
}

// reexecSelf arranca o launcher (já atualizado em disco) com o marcador definido e termina este processo.
func reexecSelf(marker string) {
	c := exec.Command(exePath(), os.Args[1:]...)
	c.Env = append(os.Environ(), marker+"=1")
	c.Stdin, c.Stdout, c.Stderr = os.Stdin, os.Stdout, os.Stderr
	if err := c.Start(); err != nil {
		log.Printf("não foi possível reiniciar o launcher atualizado (a continuar com este): %v", err)
		return
	}
	os.Exit(0)
}
