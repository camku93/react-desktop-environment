import config from "../../site.config.js";
import { SONGS } from "./songs.js";
import { PHOTOS } from "./photos.js";
import { DESKTOP_LAUNCHERS, launcherFile, launcherNode } from "./apps.js";

const filesystem = {
"/": { type:"dir", children:["bin","boot","dev","etc","home","lib","lib64","media","mnt","opt","proc","root","run","sbin","srv","sys","tmp","usr","var"] },

"/bin":   { type:"link", target:"usr/bin" },
"/sbin":  { type:"link", target:"usr/bin" },
"/lib":   { type:"link", target:"usr/lib" },
"/lib64": { type:"link", target:"usr/lib" },

"/boot": { type:"dir", children:["grub","initramfs-linux.img","vmlinuz-linux","System.map","config-linux"] },
"/boot/grub": { type:"dir", children:["grub.cfg","fonts","locale","themes"] },

"/dev":  { type:"dir", children:["null","zero","random","urandom","sda","sda1","sda2","sda3","tty","tty0","tty1","console","pts","shm","input","dri","snd"] },

"/etc":  { type:"dir", children:["fstab","hostname","hosts","os-release","passwd","shadow","group","ssh","openrc","conf.d","init.d","cron.d","motd","resolv.conf","locale.conf","makepkg.conf","pacman.conf","pacman.d","mkinitcpio.conf","locale.gen","skel","shells","sudoers","sudoers.d","profile","environment","issue","inittab","localtime","default","X11","xdg","arch-release","mtab","vconsole.conf","machine-id","nsswitch.conf","login.defs","security","pam.d","sysctl.d","modprobe.d","udev"] },
"/etc/openrc":   { type:"dir", children:["rc.conf","softlevel"] },
"/etc/conf.d":   { type:"dir", children:["hostname","net","keymaps","hwclock","modules"] },
"/etc/init.d":   { type:"dir", children:["bootmisc","fsck","hostname","keymaps","killprocs","localmount","net.lo","netmount","swap","sysfs","udev","urandom"] },
"/etc/pacman.d": { type:"dir", children:["mirrorlist"] },
"/etc/ssh":      { type:"dir", children:["sshd_config","ssh_config","known_hosts"] },

"/home":             { type:"dir", children:["{user}"] },
"/home/{user}":       { type:"dir", children:[".zshrc",".zsh_history",".config","desktop","documents","music","pictures"] },
"/etc/skel":      { type:"dir", children:[".bashrc",".bash_profile",".bash_logout",".zshrc"] },
"/etc/default":   { type:"dir", children:["useradd","grub"] },
"/etc/sudoers.d": { type:"dir", children:[] },
"/etc/X11":       { type:"dir", children:["xinit","xorg.conf.d"] },
"/etc/X11/xinit": { type:"dir", children:["xinitrc"] },
"/etc/localtime": { type:"link", target:"../usr/share/zoneinfo/UTC" },
"/etc/mtab":      { type:"link", target:"../proc/mounts" },
"/var/run":       { type:"link", target:"../run" },
"/var/lock":      { type:"link", target:"../run/lock" },
"/var/lib":       { type:"dir", children:["pacman","dbus","misc"] },
"/var/lib/pacman": { type:"dir", children:["local","sync"] },
"/home/{user}/pictures": { type:"dir", children:PHOTOS.map((p) => p.file) },

"/root/.ssh":      { type:"dir", children:["id_rsa","id_rsa.pub","authorized_keys","known_hosts"] },
"/home/{user}/.config":   { type:"dir", children:["nvim","alacritty","dunst","picom"] },
"/home/{user}/desktop":   { type:"dir", children:DESKTOP_LAUNCHERS.map(launcherFile) },
...Object.fromEntries(DESKTOP_LAUNCHERS.map((e) => [`/home/{user}/desktop/${launcherFile(e)}`, launcherNode(e)])),
"/home/{user}/documents": { type:"dir", children:["notes.txt","welcome.txt"] },
"/home/{user}/music":     { type:"dir", children:SONGS.map((s) => s.file.split("/").pop()) },
"/media": { type:"dir", children:["usb","cdrom"] },
"/mnt":   { type:"dir", children:["backup","external"] },
"/opt":   { type:"dir", children:["local"] },
"/proc":  { type:"dir", children:["1","cpuinfo","meminfo","uptime","version","loadavg","net","sys","mounts"] },
"/root":  { type:"dir", children:[".zshrc",".zsh_history",".ssh"] },
"/run":   { type:"dir", children:["lock","openrc","user","dbus","NetworkManager"] },
"/srv":   { type:"dir", children:["http","ftp"] },
"/sys":   { type:"dir", children:["block","bus","class","dev","devices","firmware","kernel","module","power"] },
"/tmp":   { type:"dir", children:["sessions","pacman-tmp"] },
"/usr":   { type:"dir", children:["bin","include","lib","lib64","local","sbin","share","src"] },
"/usr/sbin":  { type:"link", target:"bin" },
"/usr/lib64": { type:"link", target:"lib" },
"/usr/lib":   { type:"dir", children:["firmware","modules","openrc","udev","ld-linux-x86-64.so.2","libc.so.6","libm.so.6","libncursesw.so.6","libreadline.so.8","libz.so.1","os-release","pam.d"] },
"/usr/share/zoneinfo": { type:"dir", children:["America","UTC"] },
"/usr/share/zoneinfo/America": { type:"dir", children:["Chicago","New_York","Los_Angeles"] },
"/usr/bin": { type:"dir", children:["about","awk","basename","bash","cal","cat","chmod","chown","clear","cp","cut","date","df","dirname","du","echo","env","false","fastfetch","file","files","find","free","grep","groupadd","groups","head","hostname","htop","id","ifconfig","ip","kate","kill","less","ln","ls","man","mkdir","more","mount","mpv","music","mv","nano","neofetch","news","nl","nologin","nsxiv","nvim","openrc","openrc-init","pacman","passwd","ping","playerctl","poweroff","printenv","printf","ps","pwd","rc-service","rc-status","rc-update","readlink","realpath","reboot","rev","rm","rmdir","sed","seq","sh","shutdown","sleep","sort","st","stat","su","sudo","tail","tee","terminal","top","touch","tr","tree","true","uname","uniq","uptime","useradd","userdel","usermod","vi","vim","wc","whatis","which","who","whoami","xdg-open","yay","zsh"] },
"/usr/local": { type:"dir", children:["bin","lib","share","include"] },
"/usr/share": { type:"dir", children:["doc","man","fonts","applications","icons","licenses","zoneinfo","terminfo","X11"] },
"/var":       { type:"dir", children:["cache","db","empty","lib","lock","log","mail","opt","run","spool","tmp"] },
"/var/log":   { type:"dir", children:["rc.log","Xorg.0.log","pacman.log","dmesg","messages"] },
"/var/cache":         { type:"dir", children:["pacman","man"] },
"/var/cache/pacman":  { type:"dir", children:["pkg"] },

"/etc/hostname":    { type:"file", content:"{host}" },
"/etc/os-release":  { type:"link", target:"../usr/lib/os-release" },
"/usr/lib/os-release": { type:"file", content:'NAME="{os}"\nPRETTY_NAME="{os}"\nID={id}\nID_LIKE=arch\nBUILD_ID=rolling\nANSI_COLOR="38;2;23;147;209"\nHOME_URL="{url}"\nLOGO={id}' },
"/etc/arch-release": { type:"file", content:"" },
"/etc/issue":       { type:"file", content:"{os} \\r (\\l)\n" },
"/etc/machine-id":  { type:"file", content:"5a9a1f0e6c3b4d2e8f7a6b5c4d3e2f1a" },
"/etc/vconsole.conf": { type:"file", content:"KEYMAP=us" },
"/etc/shells":      { type:"file", content:"# Pathnames of valid login shells.\n# See shells(5) for details.\n\n/bin/sh\n/bin/bash\n/bin/zsh\n/usr/bin/sh\n/usr/bin/bash\n/usr/bin/zsh" },
"/etc/sudoers":     { type:"file", content:"## sudoers file.\n##\n## This file MUST be edited with the 'visudo' command as root.\n##\nDefaults env_reset\nDefaults secure_path=\"/usr/local/sbin:/usr/local/bin:/usr/bin\"\n\nroot ALL=(ALL:ALL) ALL\n\n## Uncomment to allow members of group wheel to execute any command\n%wheel ALL=(ALL:ALL) ALL\n\n@includedir /etc/sudoers.d" },
"/etc/profile":     { type:"file", content:"# /etc/profile\n\nappend_path () {\n    case \":$PATH:\" in\n        *:\"$1\":*)\n            ;;\n        *)\n            PATH=\"${PATH:+$PATH:}$1\"\n    esac\n}\n\nappend_path '/usr/local/sbin'\nappend_path '/usr/local/bin'\nappend_path '/usr/bin'\nunset -f append_path\nexport PATH\n\nif test -d /etc/profile.d/; then\n\tfor profile in /etc/profile.d/*.sh; do\n\t\ttest -r \"$profile\" && . \"$profile\"\n\tdone\n\tunset profile\nfi" },
"/etc/environment":  { type:"file", content:"#\n# This file is parsed by pam_env module\n#\n# Syntax: simple \"KEY=VAL\" pairs on separate lines\n#\nEDITOR=nvim" },
"/etc/inittab":     { type:"file", content:"# /etc/inittab: init configuration for sysvinit + openrc\n\nid:3:initdefault:\n\nsi::sysinit:/sbin/openrc sysinit\nrc::bootwait:/sbin/openrc boot\n\nl0:0:wait:/sbin/openrc shutdown\nl3:3:wait:/sbin/openrc default\nl6:6:wait:/sbin/openrc reboot\n\nc1:12345:respawn:/sbin/agetty --noclear 38400 tty1 linux\nc2:2345:respawn:/sbin/agetty 38400 tty2 linux\n\nca:12345:ctrlaltdel:/sbin/shutdown -r now" },
"/etc/default/useradd": { type:"file", content:"# useradd defaults file\nGROUP=984\nHOME=/home\nINACTIVE=-1\nEXPIRE=\nSHELL=/bin/bash\nSKEL=/etc/skel\nCREATE_MAIL_SPOOL=no" },
"/etc/X11/xinit/xinitrc": { type:"file", content:"#!/bin/sh\n\nxrdb -merge ~/.Xresources\npicom -b &\ndunst &\nexec cinnamon-session" },
"/etc/skel/.bashrc": { type:"file", content:"#\n# ~/.bashrc\n#\n\n# If not running interactively, don't do anything\n[[ $- != *i* ]] && return\n\nalias ls='ls --color=auto'\nalias grep='grep --color=auto'\nPS1='[\\u@\\h \\W]\\$ '" },
"/etc/skel/.bash_profile": { type:"file", content:"#\n# ~/.bash_profile\n#\n\n[[ -f ~/.bashrc ]] && . ~/.bashrc" },
"/etc/skel/.bash_logout": { type:"file", content:"#\n# ~/.bash_logout\n#" },
"/etc/skel/.zshrc": { type:"file", content:"# ~/.zshrc\n\nHISTFILE=~/.zsh_history\nHISTSIZE=1000\nSAVEHIST=1000\nbindkey -e\nPROMPT='[%n@%m %1~]%# '" },
"/etc/motd":        { type:"file", content:"" },
"/etc/hosts":       { type:"file", content:"# Static table lookup for hostnames.\n# See hosts(5) for details.\n127.0.0.1\tlocalhost\n127.0.1.1\t{host}\n::1\t\tlocalhost ip6-localhost ip6-loopback\nff02::1\t\tip6-allnodes\nff02::2\t\tip6-allrouters" },
"/etc/resolv.conf": { type:"file", content:"# Generated by NetworkManager\nnameserver 1.1.1.1\nnameserver 1.0.0.1\nnameserver 8.8.8.8\nsearch local" },
"/etc/fstab":       { type:"file", content:"# /etc/fstab: static file system information.\n#\n# Use 'blkid' to print the universally unique identifier for a device; this may\n# be used with UUID= as a more robust way to name devices that works even if\n# disks are added and removed. See fstab(5).\n#\n# <file system>\t<mount point>\t<type>\t<options>\t<dump>\t<pass>\nUUID=4f2e8c3a-1b7d-4e9f-a2c6-8d5e3f1a9b0c\t/\text4\trw,relatime\t0\t1\nUUID=7a1b3c5d-9e2f-4a8b-c3d6-1e4f7a2b5c8d\tnone\tswap\tsw\t0\t0\ntmpfs\t/tmp\ttmpfs\tdefaults,nosuid,nodev\t0\t0\ntmpfs\t/run\ttmpfs\tmode=0755,nosuid,nodev\t0\t0" },
"/etc/passwd":      { type:"file", content:"root:x:0:0:root:/root:/bin/zsh\nbin:x:1:1::/:/sbin/nologin\ndaemon:x:2:2:Daemon:/:/sbin/nologin\nmail:x:8:12::/var/spool/mail:/sbin/nologin\nhttp:x:33:33::/srv/http:/sbin/nologin\nnobody:x:65534:65534:Nobody:/:/sbin/nologin\n{user}:x:1000:1000::/home/{user}:/bin/zsh" },
"/etc/locale.conf": { type:"file", content:"LANG=en_US.UTF-8\nLC_ADDRESS=en_US.UTF-8\nLC_IDENTIFICATION=en_US.UTF-8\nLC_MEASUREMENT=en_US.UTF-8\nLC_MONETARY=en_US.UTF-8\nLC_NAME=en_US.UTF-8\nLC_NUMERIC=en_US.UTF-8\nLC_PAPER=en_US.UTF-8\nLC_TELEPHONE=en_US.UTF-8\nLC_TIME=en_US.UTF-8\nLC_COLLATE=C" },
"/etc/locale.gen":  { type:"file", content:"# Configuration file for locale-gen(8).\n# Uncomment the locales you want to generate.\n# A UTF-8 locale is recommended.\n#\n# To add a custom locale, copy the template from /usr/share/i18n/locales\n# and enable it here.\n#\nen_US.UTF-8 UTF-8\n#en_US ISO-8859-1\n#en_GB.UTF-8 UTF-8\n#de_DE.UTF-8 UTF-8\n#fr_FR.UTF-8 UTF-8" },
"/etc/makepkg.conf":{ type:"file", content:'#!/hint/bash\n# /etc/makepkg.conf\n\n#########################################################################\n# SOURCE ACQUISITION\n#########################################################################\nDLAGENTS=("file::/usr/bin/curl -qgC - -o %o %u"\n          "ftp::/usr/bin/curl -qgfC - --ftp-pasv --retry 3 --retry-delay 3 -o %o %u"\n          "http::/usr/bin/curl -qgb "" -fLC - --retry 3 --retry-delay 3 -o %o %u"\n          "https::/usr/bin/curl -qgb "" -fLC - --retry 3 --retry-delay 3 -o %o %u"\n          "rsync::/usr/bin/rsync --no-motd -z %u %o"\n          "scp::/usr/bin/scp -C %u %o")\nVCSCLIENTS=(bzr::breezy git::git hg::mercurial svn::subversion)\n\n#########################################################################\n# ARCHITECTURE, COMPILE FLAGS\n#########################################################################\nCAR CH=${CARCH:-$(uname -m)}\nCHOST=${CHOST:-$(uname -m)-pc-linux-gnu}\nCFLAGS="-march=native -O2 -pipe -fno-plt -fexceptions \\\n        -Wp,-D_FORTIFY_SOURCE=2 -Wformat -Werror=format-security \\\n        -fstack-clash-protection -fcf-protection"\nCXXFLAGS="$CFLAGS -Wp,-D_GLIBCXX_ASSERTIONS"\nLDFLAGS="-Wl,-O1,--sort-common,--as-needed,-z,relro,-z,now"\nRUSTFLAGS="-C opt-level=2"\nMAKEFLAGS="-j$(nproc)"\nDEBUG_CFLAGS="-g"\nDEBUG_CXXFLAGS="$DEBUG_CFLAGS"\nDEBUG_RUSTFLAGS="-C debuginfo=2"\n\n#########################################################################\n# BUILD ENVIRONMENT\n#########################################################################\nBUILDENV=(!distcc color !ccache check !sign)\nBUILDDIR=/tmp/makepkg\n\n#########################################################################\n# PACKAGING\n#########################################################################\nPKGDEST=/tmp/packages\nSRCDEST=/tmp/sources\nSRCINFO=yes\nPACKAGER="{os} <root@{host}>"\nPKGEXT=.pkg.tar.zst\nSRCEXT=.tar.gz\nPKGCOMPRESSZST=(zstd -c -T0 --)\nCOMPRESSXZ=(xz -c -z --)\nCOMPRESSBZ2=(bzip2 -c -f --)\nCOMPRESSGZ=(gzip -c -f -n --)' },
"/etc/pacman.conf": { type:"file", content:"#\n# /etc/pacman.conf\n#\n# See the pacman.conf(5) manpage for option and repository directives\n\n[options]\nHoldPkg      = pacman glibc\nArchitecture = auto\n\n# Misc options\n#UseSyslog\nColor\n#NoProgressBar\nCheckSpace\nVerbosePkgLists\nParallelDownloads = 5\nDisableDownloadTimeout\n\n[core]\nInclude = /etc/pacman.d/mirrorlist\n\n[extra]\nInclude = /etc/pacman.d/mirrorlist\n\n[multilib]\nInclude = /etc/pacman.d/mirrorlist" },
"/etc/pacman.d/mirrorlist": { type:"file", content:"################################################################################\n################# Arch Linux mirrorlist generated by Reflector #################\n################################################################################\n\n# With:       --country US --latest 5 --sort rate --save /etc/pacman.d/mirrorlist\n# When:       2024-06-06 00:00:00 UTC\n# From:       https://archlinux.org/mirrors/status/json/\n# Last Check: 2024-06-06 00:00:00 UTC\n\nServer = https://mirror.rackspace.com/archlinux/$repo/os/$arch\nServer = https://mirrors.kernel.org/archlinux/$repo/os/$arch\nServer = https://mirrors.mit.edu/archlinux/$repo/os/$arch\nServer = https://mirror.arizona.edu/archlinux/$repo/os/$arch\nServer = https://mirrors.rit.edu/archlinux/$repo/os/$arch" },
"/etc/mkinitcpio.conf": { type:"file", content:"# vim:set ft=sh\n# /etc/mkinitcpio.conf\n\n# The following modules are loaded before any boot hooks are run. Advanced\n# users may wish to specify all system modules in this array. For instance:\n#     MODULES=(piix ide_disk reiserfs)\nMODULES=()\n\n# This setting includes any additional binaries a given user may wish\n# into the CPIO image. This is run last, so it may be used to override the\n# actual binaries included by a given hook.\nBINARIES=()\n\n# This setting is similar to BINARIES above, however, files are added as-is\n# and are not parsed in any way. This is useful for config files.\nFILES=()\n\n# This is the most important setting in this file. The HOOKS control the\n# modules and scripts added to the image, and what happens at boot time.\nHOOKS=(base udev autodetect microcode modconf kms keyboard keymap consolefont block filesystems fsck)\n\n# COMPRESSION\n# Use this to compress the initramfs image. If unspecified, zstd is used.\n#COMPRESSION=\"zstd\"\n#COMPRESSION_OPTIONS=(-v -5 --long)" },
"/etc/openrc/rc.conf":  { type:"file", content:'# /etc/openrc/rc.conf\n# Global OpenRC configuration settings\n\n# Set to "YES" if you want the rc system to try to start services\n# in parallel for a slight speed improvement. When running in parallel we\n# prefix the service output with its name as the output will get mixed up.\nrc_parallel="YES"\n\n# Set rc_logger to "YES" to enable logging of rc to /var/log/rc.log\nrc_logger="YES"\nrc_log_path="/var/log/rc.log"\n\n# By default we filter the environment for security purposes.\nrc_env_allow="*"\n\n# Set unicode to "YES" to turn on unicode support for consoles.\nunicode="YES"\n\n# This is the number of tty(s) used in most of the rc-scripts.\nrc_tty_number=12\n\n# By default, OpenRC will mount a tmpfs at /run.\nrc_sys=""\n\n# rc_devices sets the default umask for devices\nrc_devices="644"' },
"/etc/conf.d/hostname": { type:"file", content:'# /etc/conf.d/hostname\n# Set the hostname variable to the name of this machine.\nhostname="{host}"' },
"/etc/conf.d/net":      { type:"file", content:'# /etc/conf.d/net\n# Global config file for net.*rc-scripts\n\n# This is basically the ifconfig argument without the ifconfig $interface\n# For more details, see the net.lo script and its dependencies.\n\n# Interface configuration\nconfig_lo="127.0.0.1/8 ::1/128"\nconfig_eth0="dhcp"\n\n# Routing\n#routes_eth0=("default via 192.168.1.1")\n\n# DNS\n#dns_servers_eth0="1.1.1.1 8.8.8.8"' },
"/etc/ssh/sshd_config": { type:"file", content:"# /etc/ssh/sshd_config\n# The strategy used for options in the default sshd_config shipped with\n# OpenSSH is to specify options with their default value where possible,\n# but leave them commented out to indicate they are not required.\n\nPort 22\n#AddressFamily any\n#ListenAddress 0.0.0.0\n#ListenAddress ::\n\nHostKey /etc/ssh/ssh_host_rsa_key\nHostKey /etc/ssh/ssh_host_ecdsa_key\nHostKey /etc/ssh/ssh_host_ed25519_key\n\n# Authentication:\nLoginGraceTime 2m\nPermitRootLogin prohibit-password\nStrictModes yes\nMaxAuthTries 6\nMaxSessions 10\n\nPubkeyAuthentication yes\nAuthorizedKeysFile .ssh/authorized_keys\n\nPasswordAuthentication no\nPermitEmptyPasswords no\n\nChallengeResponseAuthentication no\n\nUsePAM yes\n\nAllowUsers root\n\nX11Forwarding no\nPrintMotd no\n\n# Allow client to pass locale environment variables\nAcceptEnv LANG LC_*\n\nSubsystem sftp /usr/lib/openssh/sftp-server" },

"/proc/version":  { type:"file", content:"Linux version {release} ({kernel}@{host}) (gcc (GCC) 14.1.1 20240507, GNU ld (GNU Binutils) 2.42.0) #1 SMP PREEMPT_DYNAMIC Thu, 23 May 2024 19:09:33 +0000" },
"/proc/uptime":   { type:"file", content:"5230.18 10422.36" },
"/proc/loadavg":  { type:"file", content:"0.13 0.06 0.01 1/183 1024" },
"/proc/meminfo":  { type:"file", content:"MemTotal:       16384000 kB\nMemFree:         8192420 kB\nMemAvailable:   12648312 kB\nBuffers:          512040 kB\nCached:          2148432 kB\nSwapCached:            0 kB\nActive:          3124512 kB\nInactive:        1248640 kB\nActive(anon):    1812680 kB\nInactive(anon):   248320 kB\nActive(file):    1311832 kB\nInactive(file):  1000320 kB\nUnevictable:       12800 kB\nMlocked:           12800 kB\nSwapTotal:       4096000 kB\nSwapFree:        4096000 kB\nDirty:              1280 kB\nWriteback:             0 kB\nAnonPages:       1825480 kB\nMapped:           412640 kB\nShmem:            248320 kB\nKReclaimable:    312640 kB\nSlab:             412800 kB\nSReclaimable:    312640 kB\nSUnreclaim:       100160 kB\nKernelStack:       12480 kB\nPageTables:        24960 kB\nNFS_Unstable:          0 kB\nBounce:                0 kB\nWritebackTmp:          0 kB\nCommitLimit:    12288000 kB\nCommitted_AS:    4812640 kB\nVmallocTotal:   34359738367 kB\nVmallocUsed:       62720 kB\nVmallocChunk:          0 kB\nHardwareCorrupted:     0 kB\nHugePagesTotal:        0\nHugePagesFree:         0\nDirectMap4k:      162816 kB\nDirectMap2M:    16609280 kB" },
"/proc/cpuinfo":  { type:"file", content:"processor\t: 0\nvendor_id\t: GenuineIntel\ncpu family\t: 6\nmodel\t\t: 142\nmodel name\t: Virtual CPU\nstepping\t: 10\nmicrocode\t: 0xf4\ncpu MHz\t\t: 3600.000\ncache size\t: 6144 KB\nphysical id\t: 0\nsiblings\t: 8\ncore id\t\t: 0\ncpu cores\t: 4\napicid\t\t: 0\ninitial apicid\t: 0\nfpu\t\t: yes\nfpu_exception\t: yes\ncpuid level\t: 22\nwp\t\t: yes\nflags\t\t: fpu vme de pse tsc msr pae mce cx8 apic sep mtrr pge mca cmov pat pse36 clflush dts acpi mmx fxsr sse sse2 ss ht tm pbe syscall nx pdpe1gb rdtscp lm constant_tsc art arch_perfmon pebs bts rep_good nopl xtopology nonstop_tsc cpuid aperfmperf pni pclmulqdq dtes64 monitor ds_cpl vmx est tm2 ssse3 sdbg fma cx16 xtpr pdcm pcid sse4_1 sse4_2 x2apic movbe popcnt tsc_deadline_timer aes xsave avx f16c rdrand lahf_lm abm 3dnowprefetch cpuid_fault epb invpcid_single pti ssbd ibrs ibpb stibp tpr_shadow vnmi flexpriority ept vpid ept_ad fsgsbase tsc_adjust bmi1 avx2 smep bmi2 erms invpcid mpx rdseed adx smap clflushopt intel_pt xsaveopt xsavec xgetbv1 xsaves dtherm ida arat pln pts hwp hwp_notify hwp_act_window hwp_epp md_clear flush_l1d arch_capabilities\nbugs\t\t: cpu_meltdown spectre_v1 spectre_v2 spec_store_bypass l1tf mds swapgs taa itlb_multihit srbds mmio_stale_data retbleed eibrs_pbrsb\nbogomips\t: 3600.00\nclflush size\t: 64\ncache_alignment\t: 64\naddress sizes\t: 39 bits physical, 48 bits virtual\npower management:\n\nprocessor\t: 1\nvendor_id\t: GenuineIntel\ncpu family\t: 6\nmodel\t\t: 142\nmodel name\t: Virtual CPU\nstepping\t: 10\ncpu MHz\t\t: 3600.000\ncache size\t: 6144 KB\ncore id\t\t: 1\ncpu cores\t: 4\n\nprocessor\t: 2\nvendor_id\t: GenuineIntel\ncpu family\t: 6\nmodel\t\t: 142\nmodel name\t: Virtual CPU\nstepping\t: 10\ncpu MHz\t\t: 3600.000\ncache size\t: 6144 KB\ncore id\t\t: 2\ncpu cores\t: 4\n\nprocessor\t: 3\nvendor_id\t: GenuineIntel\ncpu family\t: 6\nmodel\t\t: 142\nmodel name\t: Virtual CPU\nstepping\t: 10\ncpu MHz\t\t: 3600.000\ncache size\t: 6144 KB\ncore id\t\t: 3\ncpu cores\t: 4" },

"/home/{user}/documents/notes.txt": { type:"file", content:"NOTES\n=====\n" },
"/home/{user}/documents/welcome.txt": { type:"file", content:"Welcome!\n\nThis is a text file in your documents folder. Open it with Kate, or run vim ~/documents/welcome.txt in the terminal.\n\nThe files here are in src/data/filesystem.js.\n" },
"/root/.zshrc": { type:"file", content:'# /root/.zshrc\n# Root user zsh configuration\n\nexport PATH="/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin"\nexport EDITOR=nvim\nexport VISUAL=nvim\nexport PAGER=less\n\n# History\nHISTSIZE=1000\nSAVEHIST=1000\nHISTFILE=~/.zsh_history\n\n# Completion\nautoload -Uz compinit && compinit\n\n# Prompt\nPS1="%F{red}[root@{host} %~]#%f "\n\nalias ls="ls --color=auto"\nalias ll="ls -la --color=auto"\nalias grep="grep --color=auto"' },
"/home/{user}/.zshrc": { type:"file", content:'# ~/.zshrc\n\nexport PATH="/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin"\nexport EDITOR=nvim\nexport VISUAL=nvim\nexport PAGER=less\n\n# History\nHISTSIZE=1000\nSAVEHIST=1000\nHISTFILE=~/.zsh_history\n\n# Completion\nautoload -Uz compinit && compinit\n\n# Prompt\nPS1="%F{magenta}[%n@{host} %~]$%f "\n\nalias ls="ls --color=auto"\nalias ll="ls -la --color=auto"\nalias grep="grep --color=auto"' },
"/var/log/pacman.log": { type:"file", content:"[2024-01-15T00:00:00+0000] [PACMAN] Running 'pacman -Syu'\n[2024-01-15T00:00:01+0000] [PACMAN] synchronizing package lists\n[2024-01-15T00:00:03+0000] [ALPM] transaction started\n[2024-01-15T00:00:04+0000] [ALPM] upgraded glibc (2.38-5 -> 2.39-1)\n[2024-01-15T00:00:05+0000] [ALPM] upgraded {kernel} (6.6.10-1 -> 6.7.2-1)\n[2024-01-15T00:00:06+0000] [ALPM] upgraded openrc (0.54.0 -> 0.54.2)\n[2024-01-15T00:00:07+0000] [ALPM] upgraded pacman (6.0.2-7 -> 6.1.0-1)\n[2024-01-15T00:00:08+0000] [ALPM] upgraded zsh (5.9-4 -> 5.9-5)\n[2024-01-15T00:00:09+0000] [ALPM] transaction completed\n[2024-01-15T00:00:09+0000] [PACMAN] Running 'pacman -S neovim'\n[2024-01-15T00:00:10+0000] [ALPM] installed neovim (0.9.5-1)\n[2024-06-06T00:00:00+0000] [PACMAN] Running 'pacman -Syu'\n[2024-06-06T00:00:01+0000] [PACMAN] synchronizing package lists\n[2024-06-06T00:00:03+0000] [ALPM] transaction started\n[2024-06-06T00:00:04+0000] [ALPM] upgraded pacman (6.0.2 -> 6.1.0)\n[2024-06-06T00:00:05+0000] [ALPM] upgraded openrc (0.54.0 -> 0.54.2)\n[2024-06-06T00:00:06+0000] [ALPM] transaction completed" },
"/var/log/rc.log":    { type:"file", content:"\n   OpenRC 0.54.2 is starting up {os} (x86_64) [OpenRC]\n\n * Mounting /proc ... [ ok ]\n * Mounting /run ... [ ok ]\n * /run/openrc: creating directory\n * /run/lock: creating directory\n * /run/lock: correcting owner\n * Remounting devtmpfs on /dev ... [ ok ]\n * Mounting /sys ... [ ok ]\n * Mounting security filesystem ... [ ok ]\n * Mounting debug filesystem ... [ ok ]\n * Mounting persistent storage (pstore) filesystem ... [ ok ]\n * Mounting efivars filesystem ... [ ok ]\n * Starting udev ... [ ok ]\n * Generating a rule to create a /dev/root symlink ... [ ok ]\n * Populating /dev with existing devices through uevents ... [ ok ]\n * Waiting for uevents to be processed ... [ ok ]\n * Setting system clock using the hardware clock [UTC] ... [ ok ]\n * Setting hostname to {host} ... [ ok ]\n * Bringing up loopback interface ... [ ok ]\n * Starting NetworkManager ... [ ok ]\n * Starting sshd ... [ ok ]\n * Checking local filesystems  .ext4 /dev/sda1\n * Checking local filesystems ... [ ok ]\n * Remounting filesystems ... [ ok ]\n * Mounting local filesystems ... [ ok ]\n * Setting up tmpfiles.d entries ... [ ok ]\n * Loading modules ... [ ok ]\n * Starting cronie ... [skipped]\nOpenRC 0.54.2 runlevel: default started." },
"/var/log/messages":  { type:"file", content:"Jun  6 00:00:00 {host} kernel: Linux version {release} ({kernel}@{host})\nJun  6 00:00:00 {host} kernel: Command line: BOOT_IMAGE=/boot/vmlinuz-linux root=UUID=4f2e8c3a-1b7d-4e9f-a2c6-8d5e3f1a9b0c rw quiet loglevel=3\nJun  6 00:00:00 {host} kernel: BIOS-provided physical RAM map:\nJun  6 00:00:00 {host} kernel: ACPI: RSDP 0x00000000000F05B0 000024 (v02 BOCHS )\nJun  6 00:00:00 {host} kernel: ACPI: IRQ0 used by override.\nJun  6 00:00:00 {host} kernel: PCI: Using configuration type 1 for base access\nJun  6 00:00:01 {host} kernel: NET: Registered PF_INET protocol family\nJun  6 00:00:01 {host} kernel: NET: Registered PF_INET6 protocol family\nJun  6 00:00:01 {host} kernel: clocksource: tsc-early: mask: 0xffffffffffffffff\nJun  6 00:00:01 {host} kernel: EXT4-fs (sda1): mounted filesystem with ordered data mode\nJun  6 00:00:02 {host} openrc[1]: sysinit runlevel started\nJun  6 00:00:03 {host} openrc[1]: boot runlevel started\nJun  6 00:00:04 {host} openrc[1]: default runlevel started\nJun  6 00:00:04 {host} sshd[312]: Server listening on 0.0.0.0 port 22\nJun  6 00:00:04 {host} sshd[312]: Server listening on :: port 22\nJun  6 00:00:05 {host} NetworkManager[298]: <info> NetworkManager (version 1.46.0) is starting\nJun  6 00:00:05 {host} NetworkManager[298]: <info> Read config: /etc/NetworkManager/NetworkManager.conf\nJun  6 00:00:06 {host} NetworkManager[298]: <info> device (eth0): state change: disconnected -> prepare\nJun  6 00:00:06 {host} NetworkManager[298]: <info> device (eth0): state change: prepare -> config\nJun  6 00:00:07 {host} NetworkManager[298]: <info> device (eth0): state change: config -> ip-config\nJun  6 00:00:08 {host} NetworkManager[298]: <info> (eth0): DHCPv4 state changed connected" },
"/etc/shadow": { type:"file", content:"root:$6$EXAMPLE$EXAMPLE:19880:0:99999:7:::\nbin:!*:19880::::::\ndaemon:!*:19880::::::\nhttp:!*:19880::::::\nnobody:!*:19880::::::\n{user}::20434:0:99999:7:::" },
"/etc/group": { type:"file", content:"root:x:0:root\nbin:x:1:root,bin,daemon\ndaemon:x:2:root,bin,daemon\nwheel:x:10:root,{user}\naudio:x:92:{user}\nvideo:x:91:{user}\nhttp:x:33:\nusers:x:984:{user}\n{user}:x:1000:" },
"/etc/openrc/softlevel": { type:"file", content:"default" },
"/etc/conf.d/keymaps": { type:"file", content:'# /etc/conf.d/keymaps\nkeymap="us"\nwindowkeys="YES"\nfix_euro="NO"' },
"/etc/conf.d/hwclock": { type:"file", content:'# /etc/conf.d/hwclock\nclock="UTC"\nclock_systohc="YES"' },
"/etc/conf.d/modules": { type:"file", content:'# /etc/conf.d/modules\nmodules="snd_hda_intel"' },
"/etc/ssh/ssh_config": { type:"file", content:"# /etc/ssh/ssh_config\nHost *\n    ForwardAgent no\n    ForwardX11 no\n    PasswordAuthentication no\n    ServerAliveInterval 60" },
"/etc/ssh/known_hosts": { type:"file", content:"" },
"/root/.ssh/id_rsa": { type:"file", content:"-----BEGIN OPENSSH PRIVATE KEY-----\nEXAMPLE\n-----END OPENSSH PRIVATE KEY-----" },
"/root/.ssh/id_rsa.pub": { type:"file", content:"ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIEXAMPLEKEYEXAMPLEKEYEXAMPLEKEYEXAMPLEKEY root@{host}" },
"/root/.ssh/authorized_keys": { type:"file", content:"ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIEXAMPLEKEYEXAMPLEKEYEXAMPLEKEYEXAMPLEKEY root@{host}" },
"/root/.ssh/known_hosts": { type:"file", content:"" },
"/boot/grub/grub.cfg": { type:"file", content:"set default=0\nset timeout=3\n\nmenuentry '{os}' {\n    linux /vmlinuz-linux root=UUID=4f2e8c3a-1b7d-4e9f-a2c6-8d5e3f1a9b0c rw quiet loglevel=3\n    initrd /initramfs-linux.img\n}" },
"/boot/config-linux": { type:"file", content:"CONFIG_LOCALVERSION=\"-{host}\"\nCONFIG_DEFAULT_HOSTNAME=\"{host}\"\nCONFIG_PREEMPT_DYNAMIC=y\nCONFIG_SND_HDA_INTEL=m" },
"/proc/mounts": { type:"file", content:"/dev/sda1 / ext4 rw,relatime 0 0\nproc /proc proc rw,nosuid,nodev,noexec,relatime 0 0\nsysfs /sys sysfs rw,nosuid,nodev,noexec,relatime 0 0\ntmpfs /tmp tmpfs rw,nosuid,nodev 0 0\ntmpfs /run tmpfs rw,nosuid,nodev,mode=755 0 0" },
"/var/log/dmesg": { type:"file", content:"[    0.000000] Linux version {release} ({kernel}@{host})\n[    0.000000] Command line: BOOT_IMAGE=/boot/vmlinuz-linux root=UUID=4f2e8c3a-1b7d-4e9f-a2c6-8d5e3f1a9b0c rw quiet loglevel=3\n[    0.412311] ACPI: Interpreter enabled\n[    1.208842] snd_hda_intel 0000:00:1f.3: enabling device\n[    2.004417] EXT4-fs (sda1): mounted filesystem with ordered data mode\n[    3.661020] e1000e 0000:00:1f.6 eth0: NIC Link is Up 1000 Mbps Full Duplex" },
"/var/log/Xorg.0.log": { type:"file", content:"[     4.112] X.Org X Server 1.21.1.13\n[     4.112] Current Operating System: Linux {host} {release} x86_64\n[     4.118] (==) Using config directory: \"/etc/X11/xorg.conf.d\"\n[     4.301] (II) LoadModule: \"modesetting\"\n[     4.560] (II) modeset(0): Output eDP-1 connected\n[     4.561] (II) modeset(0): Using exact sizes for initial modes" },
"/root/.zsh_history": { type:"file", content:"rc-update add sshd default\nrc-service sshd start" },
"/home/{user}/.zsh_history": { type:"file", content:"sudo pacman -Syu\nfastfetch" }
};

const values = {
  user: config.username,
  host: config.hostname,
  os: config.os,
  id: config.os.toLowerCase().replace(/[^a-z0-9._-]/g, ""),
  url: config.url,
  kernel: config.kernel,
  release: config.kernelVersion,
};

const fill = (text) => text.replace(/\{(user|host|os|id|url|kernel|release)\}/g, (_, key) => values[key]);

for (const [path, node] of Object.entries(filesystem)) {
  if (node.content) node.content = fill(node.content);
  if (node.children) node.children = node.children.map(fill);
  if (fill(path) === path) continue;
  filesystem[fill(path)] = node;
  delete filesystem[path];
}

export default filesystem;
