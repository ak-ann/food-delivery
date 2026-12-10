// Единый набор линейных иконок интерфейса (без внешних зависимостей)

const ICONS = {
    orders: (
        <>
            <path d="M6 3h12a1 1 0 0 1 1 1v16l-3-2-3 2-3-2-3 2V4a1 1 0 0 1 1-1Z" />
            <path d="M9 8h6M9 12h6M9 16h3" />
        </>
    ),
    analytics: (
        <>
            <path d="M4 20V11M10 20V5M16 20v-6M22 20H2" />
        </>
    ),
    bell: (
        <>
            <path d="M18 8a6 6 0 1 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9" />
            <path d="M10.3 21a2 2 0 0 0 3.4 0" />
        </>
    ),
    sun: (
        <>
            <circle cx="12" cy="12" r="4" />
            <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
        </>
    ),
    moon: <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z" />,
    menu: <path d="M4 6h16M4 12h16M4 18h16" />,
    close: <path d="m6 6 12 12M18 6 6 18" />,
    plus: <path d="M12 5v14M5 12h14" />,
    search: (
        <>
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.5-3.5" />
        </>
    ),
    refresh: (
        <>
            <path d="M21 12a9 9 0 1 1-2.6-6.4" />
            <path d="M21 3v6h-6" />
        </>
    ),
    download: (
        <>
            <path d="M12 3v12" />
            <path d="m7 10 5 5 5-5" />
            <path d="M4 21h16" />
        </>
    ),
    edit: (
        <>
            <path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16v4Z" />
            <path d="m13.5 6.5 4 4" />
        </>
    ),
    trash: (
        <>
            <path d="M4 7h16" />
            <path d="M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" />
            <path d="M6 7l1 13a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1l1-13" />
            <path d="M10 11v6M14 11v6" />
        </>
    ),
    phone: (
        <path d="M6.6 3h2.7l1.6 4.2-2 1.4a13 13 0 0 0 5.5 5.5l1.4-2L20 13.7v2.7a2.6 2.6 0 0 1-2.9 2.6A16.4 16.4 0 0 1 4 5.9 2.6 2.6 0 0 1 6.6 3Z" />
    ),
    pin: (
        <>
            <path d="M12 21s7-5.6 7-11a7 7 0 1 0-14 0c0 5.4 7 11 7 11Z" />
            <circle cx="12" cy="10" r="2.6" />
        </>
    ),
    store: (
        <>
            <path d="M4 9h16l-1-5H5L4 9Z" />
            <path d="M5 9v11h14V9" />
            <path d="M9 20v-6h6v6" />
        </>
    ),
    cart: (
        <>
            <path d="M3 4h2l2.2 10.2a1 1 0 0 0 1 .8h8.9a1 1 0 0 0 1-.8L20 7H6" />
            <circle cx="9.5" cy="19" r="1.4" />
            <circle cx="17.5" cy="19" r="1.4" />
        </>
    ),
    money: (
        <>
            <rect x="3" y="6" width="18" height="13" rx="2" />
            <path d="M3 10h18" />
            <circle cx="12" cy="14.5" r="1.5" />
        </>
    ),
    users: (
        <>
            <circle cx="9" cy="8" r="3.4" />
            <path d="M3 20a6 6 0 0 1 12 0" />
            <path d="M16 5.2a3.4 3.4 0 0 1 0 6.6M17.5 20a5.6 5.6 0 0 0-1.2-3.5" />
        </>
    ),
    clock: (
        <>
            <circle cx="12" cy="12" r="9" />
            <path d="M12 7v5.2l3.4 2" />
        </>
    ),
    check: <path d="m5 12.5 4.5 4.5L19 7.5" />,
    alert: (
        <>
            <path d="M12 3 2.5 20h19L12 3Z" />
            <path d="M12 9v5M12 17.2v.1" />
        </>
    ),
    chevronDown: <path d="m6 9 6 6 6-6" />,
    database: (
        <>
            <ellipse cx="12" cy="5.5" rx="8" ry="3" />
            <path d="M4 5.5v6c0 1.7 3.6 3 8 3s8-1.3 8-3v-6" />
            <path d="M4 11.5v6c0 1.7 3.6 3 8 3s8-1.3 8-3v-6" />
        </>
    ),
    logout: (
        <>
            <path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3" />
            <path d="M10 8l-4 4 4 4M6 12h10" />
        </>
    ),
    arrowRight: <path d="M5 12h14M13 6l6 6-6 6" />,
    spark: (
        <>
            <path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3Z" />
            <path d="M18.5 15.5l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8.8-2.2Z" />
        </>
    ),
    wifi: (
        <>
            <path d="M3 9a15 15 0 0 1 18 0M6 12.5a10 10 0 0 1 12 0M9.5 16a5 5 0 0 1 5 0" />
            <path d="M12 19.5h.01" />
        </>
    ),
    box: (
        <>
            <path d="m12 3 8 4.5v9L12 21l-8-4.5v-9L12 3Z" />
            <path d="m4 7.5 8 4.5 8-4.5M12 12v9" />
        </>
    ),
    filter: <path d="M4 5h16l-6.2 7.2V19l-3.6 2v-8.8L4 5Z" />
};

function Icon({ name, size = 18, strokeWidth = 1.7, className = '' }) {
    const glyph = ICONS[name];

    if (!glyph) {
        return null;
    }

    return (
        <svg
            className={`icon ${className}`.trim()}
            width={size}
            height={size}
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            focusable="false"
        >
            {glyph}
        </svg>
    );
}

export default Icon;
