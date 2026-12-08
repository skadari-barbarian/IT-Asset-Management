import "./globals.css";

export const metadata = {
    title: "IT Asset Manager",
    description: "Enterprise IT Asset, Employee, Assignment & License Management System"
};

export default function RootLayout({ children }) {
    return (
        <html lang="en">
            <head>
                <link
                    rel="stylesheet"
                    href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css"
                />
            </head>
            <body>{children}</body>
        </html>
    );
}
