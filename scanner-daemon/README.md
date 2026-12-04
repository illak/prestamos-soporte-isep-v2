# Daemon USB del Escáner para Tótem ISEP

Este servicio ligero en Node.js puro escucha permanentemente un lector de códigos QR/barras conectado por USB y envía cada lectura a `POST /api/totem/scan` para que la pantalla del tótem (`/totem`) muestre el equipo al instante vía **Server-Sent Events (SSE)**.

> **Nota:** Si el navegador del tótem corre en modo kiosko con foco y tu lector USB emula un teclado estándar (HID), `/totem` ya escucha globalmente el teclado HID **sin necesidad** de correr este daemon. El daemon es ideal cuando querés lectura directa por puerto serie USB-COM (`/dev/ttyACM0`) o por `evdev` (`/dev/input/by-id/...`) sin depender del foco de la ventana.

## 1. Detectar el lector USB

```bash
# Modo USB Serial (CDC / COM virtual):
ls -la /dev/ttyACM* /dev/ttyUSB*

# Modo teclado HID directo (evdev):
ls -la /dev/input/by-id/
```

## 2. Ejecución manual

```bash
# Modo Serial (por defecto)
SCANNER_MODE=serial SCANNER_DEVICE=/dev/ttyACM0 API_URL=http://localhost:3000/api node index.js

# Modo evdev (requiere pertenecer al grupo `input`; agregá SCANNER_KEYMAP=es si tu pistola está en layout Español/LatAm)
SCANNER_MODE=evdev SCANNER_KEYMAP=es SCANNER_DEVICE=/dev/input/by-id/usb-Mi_Escaner-event-kbd API_URL=http://localhost:3000/api node index.js

# Modo pruebas sin hardware (escribir código y Enter)
SCANNER_MODE=stdin API_URL=http://localhost:3000/api node index.js
```

## 3. Regla udev recomendada (permisos y nombre fijo)

Creá `/etc/udev/rules.d/99-totem-scanner.rules` ajustando `idVendor` y `idProduct` (obtenidos con `lsusb`):

```udev
SUBSYSTEM=="tty", ATTRS{idVendor}=="1234", ATTRS{idProduct}=="5678", SYMLINK+="totem-scanner", MODE="0660", GROUP="dialout"
```

Recargá reglas:
```bash
sudo udevadm control --reload-rules && sudo udevadm trigger
```

## 4. Servicio Systemd

Copiá `totem-scanner.service` a `/etc/systemd/system/totem-scanner.service`, ajustá `User`, `SCANNER_MODE` y `SCANNER_DEVICE`, y activalo:

```bash
sudo systemctl daemon-reload
sudo systemctl enable --now totem-scanner.service
sudo journalctl -u totem-scanner.service -f
```

## 5. Arranque de Chromium en modo Kiosko (pantalla táctil)

```bash
chromium --kiosk --noerrdialogs --disable-infobars --overscroll-history-navigation=0 http://localhost:3000/totem
```
