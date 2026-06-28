// src/app/page.tsx - Government Photo Resizer & Compressor UI
'use client';

import React, { useState, useRef } from 'react';

interface Preset {
    name: string;
    width: number;
    height: number;
    description: string;
}

const PRESETS: Record<string, Preset> = {
    inPassport: { name: 'Indian Passport', width: 350, height: 450, description: '3.5 cm x 4.5 cm' },
    inSignature: { name: 'Indian Signature', width: 350, height: 150, description: '3.5 cm x 1.5 cm' },
    usPassport: { name: 'US Passport', width: 600, height: 600, description: '2 x 2 inches' },
    custom: { name: 'Custom size', width: 400, height: 400, description: 'Enter custom pixels' }
};

export default function Home() {
    const [file, setFile] = useState<File | null>(null);
    const [sourcePreview, setSourcePreview] = useState<string | null>(null);
    const [outputPreview, setOutputPreview] = useState<string | null>(null);
    
    // Config states
    const [presetKey, setPresetKey] = useState<string>('inPassport');
    const [customWidth, setCustomWidth] = useState<string>('350');
    const [customHeight, setCustomHeight] = useState<string>('450');
    const [targetSize, setTargetSize] = useState<number>(100); // 100 KB max limit
    const [format, setFormat] = useState<string>('jpeg');

    // UI Status
    const [status, setStatus] = useState<'idle' | 'processing' | 'done' | 'error'>('idle');
    const [errorMessage, setErrorMessage] = useState<string>('');
    const [outputSizeKb, setOutputSizeKb] = useState<number | null>(null);
    const [dragActive, setDragActive] = useState<boolean>(false);

    const fileInputRef = useRef<HTMLInputElement>(null);

    // Helpers to parse final dimensions
    const getFinalDimensions = () => {
        if (presetKey === 'custom') {
            return {
                width: parseInt(customWidth, 10) || 400,
                height: parseInt(customHeight, 10) || 400
            };
        }
        const preset = PRESETS[presetKey];
        return { width: preset.width, height: preset.height };
    };

    // Load file helper
    const handleFileLoad = (selectedFile: File) => {
        const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
        if (!allowedTypes.includes(selectedFile.type.toLowerCase())) {
            alert('Invalid file format. Please upload a JPEG, PNG, or WebP image.');
            return;
        }
        setFile(selectedFile);
        setSourcePreview(URL.createObjectURL(selectedFile));
        setOutputPreview(null);
        setOutputSizeKb(null);
        setStatus('idle');
    };

    // Input handlers
    const handleFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files && e.target.files[0]) {
            handleFileLoad(e.target.files[0]);
        }
    };

    // Drag-and-drop handlers
    const handleDrag = (e: React.DragEvent) => {
        e.preventDefault();
        e.stopPropagation();
        if (e.type === 'dragenter' || e.type === 'dragover') {
            setDragActive(true);
        } else if (e.type === 'dragleave') {
            setDragActive(false);
        }
    };

    const handleDrop = (e: React.DragEvent) => {
        e.preventDefault();
        e.stopPropagation();
        setDragActive(false);
        if (e.dataTransfer.files && e.dataTransfer.files[0]) {
            handleFileLoad(e.dataTransfer.files[0]);
        }
    };

    // Submit payload to server
    const handleProcessImage = async () => {
        if (!file) return;

        setStatus('processing');
        setErrorMessage('');
        
        try {
            const formData = new FormData();
            formData.append('image', file);
            
            const { width, height } = getFinalDimensions();
            formData.append('width', width.toString());
            formData.append('height', height.toString());
            formData.append('targetSize', targetSize.toString());
            formData.append('format', format);

            const response = await fetch('/api/resize', {
                method: 'POST',
                body: formData
            });

            if (!response.ok) {
                const errData = await response.json();
                throw new Error(errData.error || 'Failed to process image.');
            }

            // Read the returned binary stream
            const imageBlob = await response.blob();
            const url = URL.createObjectURL(imageBlob);
            
            setOutputPreview(url);
            setOutputSizeKb(Math.round(imageBlob.size / 1024));
            setStatus('done');

        } catch (error: any) {
            console.error(error);
            setStatus('error');
            setErrorMessage(error.message || 'An error occurred during image resizing.');
        }
    };

    // Download action
    const handleDownload = () => {
        if (!outputPreview) return;
        
        const link = document.createElement('a');
        link.href = outputPreview;
        link.download = `government_ready_${Date.now()}.${format}`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };

    const triggerFileInput = () => {
        fileInputRef.current?.click();
    };

    const { width: dispWidth, height: dispHeight } = getFinalDimensions();

    return (
        <div className="app-container">
            <div className="app-header">
                <span className="security-badge">
                    <i className="fa-solid fa-shield-halved"></i> 100% Secure In-Memory Processing (No Permanent Storage)
                </span>
                <h1 className="app-title">GovPhoto Resizer & Compressor</h1>
                <p className="app-subtitle">Instantly format photos for UPSC, SSC, Passport, and other government application portals.</p>
            </div>

            <main className="workspace-card">
                {/* Upload Zone */}
                <div 
                    className={`upload-zone ${dragActive ? 'drag-active' : ''}`}
                    onDragEnter={handleDrag}
                    onDragLeave={handleDrag}
                    onDragOver={handleDrag}
                    onDrop={handleDrop}
                    onClick={triggerFileInput}
                >
                    <input 
                        type="file" 
                        ref={fileInputRef} 
                        style={{ display: 'none' }} 
                        onChange={handleFileInput}
                        accept=".jpg,.jpeg,.png,.webp"
                    />
                    <div className="upload-icon">
                        <i className="fa-solid fa-cloud-arrow-up"></i>
                    </div>
                    {file ? (
                        <div>
                            <p className="upload-text">Selected: {file.name}</p>
                            <p className="upload-subtext">{(file.size / 1024 / 1024).toFixed(2)} MB • Click or drag to replace</p>
                        </div>
                    ) : (
                        <div>
                            <p className="upload-text">Drag & Drop Image Here</p>
                            <p className="upload-subtext">Supports JPEG, JPG, PNG, and WebP • Click to browse files</p>
                        </div>
                    )}
                </div>

                {/* Configuration Options */}
                {file && (
                    <div>
                        <div className="presets-container">
                            {Object.entries(PRESETS).map(([key, preset]) => (
                                <button
                                    key={key}
                                    type="button"
                                    className={`preset-chip ${presetKey === key ? 'active' : ''}`}
                                    onClick={() => setPresetKey(key)}
                                >
                                    {preset.name} ({preset.description})
                                </button>
                            ))}
                        </div>

                        {presetKey === 'custom' && (
                            <div className="config-grid" style={{ marginBottom: '1.5rem' }}>
                                <div>
                                    <label className="form-label">Width (pixels)</label>
                                    <input 
                                        type="number" 
                                        className="form-input" 
                                        value={customWidth} 
                                        onChange={(e) => setCustomWidth(e.target.value)}
                                        min="50" 
                                        max="3000"
                                    />
                                </div>
                                <div>
                                    <label className="form-label">Height (pixels)</label>
                                    <input 
                                        type="number" 
                                        className="form-input" 
                                        value={customHeight} 
                                        onChange={(e) => setCustomHeight(e.target.value)}
                                        min="50" 
                                        max="3000"
                                    />
                                </div>
                            </div>
                        )}

                        <div className="config-grid">
                            {/* Target size limit slider */}
                            <div className="slider-container">
                                <div className="slider-info">
                                    <span className="form-label">Target Size Limit</span>
                                    <span style={{ fontWeight: 700, color: 'var(--blue-glow)' }}>Under {targetSize} KB</span>
                                </div>
                                <input 
                                    type="range" 
                                    className="slider-bar" 
                                    min="10" 
                                    max="500" 
                                    value={targetSize} 
                                    onChange={(e) => setTargetSize(parseInt(e.target.value, 10))}
                                />
                            </div>

                            {/* Format Selector */}
                            <div>
                                <label className="form-label">Output Format</label>
                                <select 
                                    className="form-select" 
                                    value={format} 
                                    onChange={(e) => setFormat(e.target.value)}
                                >
                                    <option value="jpeg">JPEG (.jpg) - Recommended for Gov Portals</option>
                                    <option value="png">PNG (.png)</option>
                                    <option value="webp">WebP (.webp)</option>
                                </select>
                            </div>
                        </div>

                        <div style={{ marginTop: '2.5rem' }}>
                            <button 
                                className="btn-action" 
                                onClick={handleProcessImage}
                                disabled={status === 'processing'}
                            >
                                {status === 'processing' ? (
                                    <span><i className="fa-solid fa-spinner fa-spin"></i> Processing & Optimizing...</span>
                                ) : (
                                    'Process & Resize Image'
                                )}
                            </button>
                        </div>
                    </div>
                )}

                {/* Preview & Download Area */}
                {file && (status === 'done' || status === 'processing' || outputPreview) && (
                    <div className="preview-area">
                        <div className="preview-box">
                            <h3 className="preview-title">Original Preview</h3>
                            <div className="image-frame">
                                {sourcePreview && (
                                    <img src={sourcePreview} className="preview-img" alt="Source upload" />
                                )}
                            </div>
                            <div className="meta-info">
                                Size: <span>{(file.size / 1024).toFixed(1)} KB</span>
                            </div>
                        </div>

                        <div className="preview-box">
                            <h3 className="preview-title">Compressed Output</h3>
                            <div className="image-frame" style={{ border: status === 'done' ? '1px solid rgba(16, 185, 129, 0.3)' : '' }}>
                                {status === 'processing' ? (
                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', color: 'var(--text-secondary)' }}>
                                        <i className="fa-solid fa-circle-notch fa-spin" style={{ fontSize: '2rem', color: 'var(--blue-glow)' }}></i>
                                        <span>Re-optimizing quality...</span>
                                    </div>
                                ) : outputPreview ? (
                                    <img src={outputPreview} className="preview-img" alt="Resized output" />
                                ) : (
                                    <span style={{ color: 'var(--text-secondary)' }}>Ready to compress</span>
                                )}
                            </div>
                            <div className="meta-info">
                                Dimensions: <span>{dispWidth} x {dispHeight} px</span>
                                {outputSizeKb !== null && (
                                    <span style={{ marginLeft: '1rem' }}>
                                        File Size: <span style={{ color: 'var(--success-green)' }}>{outputSizeKb} KB</span>
                                    </span>
                                )}
                            </div>
                        </div>
                    </div>
                )}

                {/* Download Button */}
                {status === 'done' && outputPreview && (
                    <div style={{ marginTop: '2.5rem' }}>
                        <button className="btn-action" onClick={handleDownload} style={{ background: 'linear-gradient(135deg, var(--success-green) 0%, #065f46 100%)', boxShadow: '0 4px 12px rgba(16, 185, 129, 0.3)' }}>
                            <i className="fa-solid fa-download"></i> Download Government-Ready Photo
                        </button>
                        <p className="info-note">
                            <i className="fa-solid fa-circle-info"></i> Safely saved. This file was processed strictly in-memory and will not persist on disk.
                        </p>
                    </div>
                )}

                {status === 'error' && (
                    <div style={{ marginTop: '2rem', padding: '1rem', background: 'rgba(239, 68, 68, 0.1)', border: '1px solid rgba(239, 68, 68, 0.3)', color: '#ef4444', borderRadius: '8px', textAlign: 'center' }}>
                        <i className="fa-solid fa-circle-exmark"></i> {errorMessage}
                    </div>
                )}
            </main>

            <footer className="app-footer">
                <p>&copy; 2026 Resizer Tool. Built with high-security Next.js server-side sanitization.</p>
                <p>Designed for compliance with standard government application platforms.</p>
            </footer>
        </div>
    );
}
