# Usage: ptyrec.py RAWLOG CMD [ARGS...]
# Runs CMD in a pty, passes its output and our input through, and copies each pane resize to it.
# RAWLOG gets every byte CMD wrote. RAWLOG.idx gets one line per read: time, offset, length.
import fcntl, os, pty, select, signal, sys, termios, time, tty

log = open(sys.argv[1], 'wb')
idx = open(sys.argv[1] + '.idx', 'w')
pid, fd = pty.fork()
if pid == 0:
    os.execvp(sys.argv[2], sys.argv[2:])


def resize(*_):
    fcntl.ioctl(fd, termios.TIOCSWINSZ, fcntl.ioctl(0, termios.TIOCGWINSZ, b'\0' * 8))
    os.kill(pid, signal.SIGWINCH)


resize()
signal.signal(signal.SIGWINCH, resize)
saved = termios.tcgetattr(0)
tty.setraw(0)
try:
    while True:
        try:
            ready, _, _ = select.select([0, fd], [], [])
        except InterruptedError:
            continue
        if fd in ready:
            try:
                data = os.read(fd, 65536)
            except OSError:
                break
            if not data:
                break
            idx.write(f'{time.time():.4f} {log.tell()} {len(data)}\n')
            log.write(data)
            view = memoryview(data)
            while view:
                view = view[os.write(1, view):]
        if 0 in ready:
            os.write(fd, os.read(0, 4096))
finally:
    termios.tcsetattr(0, termios.TCSADRAIN, saved)
    log.close()
    idx.close()
    os.waitpid(pid, 0)
