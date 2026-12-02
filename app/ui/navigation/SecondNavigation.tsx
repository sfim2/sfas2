"use client";

import Image from "next/image";
import StevensLogo from "@/public/Stevens.png";
import { Navbar, Nav, Container } from "react-bootstrap";
import { useEffect, useState } from "react";

const localAccounts = process.env.NEXT_PUBLIC_SFIM_REGISTRATION === "1";

export default function SecondNavigation() {
    const [signedIn, setSignedIn] = useState<boolean | null>(localAccounts ? null : false);
    const [signingOut, setSigningOut] = useState(false);
    const [sessionError, setSessionError] = useState("");

    useEffect(() => {
        if (!localAccounts) return;

        const controller = new AbortController();
        fetch("/api/session/", { signal: controller.signal })
            .then(async (response) => {
                if (!response.ok) throw new Error("Session check failed");
                const session = await response.json();
                setSignedIn(session.signedIn === true);
            })
            .catch(() => {
                if (!controller.signal.aborted) setSignedIn(false);
            });
        return () => controller.abort();
    }, []);

    async function signOut() {
        if (signingOut) return;
        setSigningOut(true);
        setSessionError("");
        try {
            const response = await fetch("/api/session/", { method: "DELETE" });
            if (!response.ok) throw new Error("Sign-out failed");
            setSignedIn(false);
        } catch {
            setSessionError("We could not sign you out. Please try again.");
        } finally {
            setSigningOut(false);
        }
    }

    return (
        <Navbar expand="xl" sticky="top" className="sfim-nav" style={{ backgroundColor: '#A32638', minHeight: '80px' }}>
            <style>{`
                .sfim-nav {
                    position: relative;
                }

                .sfim-nav .navbar-collapse {
                    background-color: #A32638;
                }

                .sfim-nav .navbar-nav .nav-link {
                    color: #ffffff !important;
                    font-weight: 700;
                }

                .sfim-nav .navbar-title {
                    position: absolute;
                    left: 50%;
                    transform: translateX(-50%);
                    color: #ffffff;
                    font-weight: 700;
                    white-space: nowrap;
                }

                .sfim-nav-title {
                    position: absolute;
                    left: 50%;
                    top: 50%;
                    transform: translate(-50%, -50%);
                    color: #ffffff;
                    font-weight: 700;
                    white-space: nowrap;
                    text-transform: uppercase;
                }

                .sfim-nav .home-link {
                    display: inline-flex;
                }

                .sfim-nav-title.desktop-title {
                    display: inline-flex;
                }

                .sfim-nav-title.mobile-title {
                    display: none;
                }

                @media (max-width: 1199px) {
                    .sfim-nav .navbar-collapse {
                        background-color: transparent;
                        margin-top: 0;
                        padding: 8px 12px 10px 12px;
                        border-top: 0;
                    }

                    .sfim-nav .navbar-nav .nav-link {
                        color: #A32638 !important;
                        padding: 12px 14px;
                    }

                    .sfim-nav .navbar-nav {
                        background-color: #ffffff;
                        border: 1px solid rgba(163, 38, 56, 0.35);
                        border-radius: 10px;
                        overflow: hidden;
                    }

                    .sfim-nav .navbar-nav .nav-link + .nav-link {
                        border-top: 1px solid rgba(163, 38, 56, 0.2);
                    }

                    .sfim-nav .home-link {
                        display: none;
                    }

                    .sfim-nav-title.desktop-title {
                        display: none;
                    }

                    .sfim-nav-title.mobile-title {
                        display: inline-flex;
                    }

                    .sfim-nav-title {
                        text-transform: none;
                        font-size: 0.95rem;
                    }
                }
            `}</style>
            <Container fluid className="h-full p-0 m-0">
                <Navbar.Brand 
                    href="https://www.stevens.edu" 
                    target="_blank"
                    className="h-full p-0 m-0 flex items-center"
                    style={{ height: '80px' }} // Explicit height for brand container
                >
                    <div style={{
                        height: '96px',
                        width: '70px',
                        position: 'relative',
                        aspectRatio: '1/1' // Adjust this based on your logo's aspect ratio
                    }}>
                        <Image 
                            src={StevensLogo}
                            alt="The Stevens logo that links to the stevens.edu website"
                            fill // This makes the image fill the parent container
                            style={{ 
                                objectFit: 'contain',
                                padding: '5px',
                                backgroundColor: 'white'
                            }}
                            priority
                            sizes="(max-width: 768px) 100px, 150px" // Adjust these values as needed
                        />
                    </div>
                </Navbar.Brand>
                <Nav.Link className="px-3 text-lg home-link" href="/">Home</Nav.Link>
                <Nav.Link className="px-3 text-lg home-link" href="/introduction">Introduction</Nav.Link>
                <Nav.Link className="px-3 text-lg home-link" href="/sign-up/">My Alerts</Nav.Link>
                <Navbar.Toggle aria-controls="basic-navbar-nav" className="mr-2" />
                <span className="sfim-nav-title desktop-title">Stevens Flood Inundation Mapper</span>
                <Nav.Link href="/" className="sfim-nav-title mobile-title" aria-label="Stevens Flood Inundation Mapper">
                    Stevens Flood Inundation Mapper
                </Nav.Link>
                <Navbar.Collapse id="basic-navbar-nav">
                    <Nav className="ms-auto">
                        <Nav.Link className="px-3 text-lg d-xl-none" href="/sign-up/">My Alerts</Nav.Link>
                        {signedIn === true && (
                            <Nav.Link as="button" type="button" className="px-3 text-lg text-start"
                                disabled={signingOut} onClick={signOut}>
                                {signingOut ? "SIGNING OUT…" : "SIGN OUT"}
                            </Nav.Link>
                        )}
                        {sessionError && <span className="px-3 text-bg-light" role="alert">{sessionError}</span>}
                        {signedIn === false && <Nav.Link className="px-3 text-lg" href="/sign-in/">SIGN IN</Nav.Link>}
                        <Nav.Link
                            className="px-3 text-lg d-xl-none"
                            href="/introduction"
                        >
                            INTRODUCTION
                        </Nav.Link>
                        <Nav.Link
                            className="px-3 text-lg"
                            href="https://hudson.dl.stevens-tech.edu/sfas/" 
                            target="_blank"
                            rel="noopener noreferrer"
                        >
                            SFAS
                        </Nav.Link>
                        <Nav.Link
                            className="px-3 text-lg"
                            href="https://www.stevens.edu/davidson-laboratory"
                            target="_blank"
                            rel="noopener noreferrer"
                        >
                            DAVIDSON LABORATORY
                        </Nav.Link>
                    </Nav>
                </Navbar.Collapse>
            </Container>
        </Navbar>
    );
}
