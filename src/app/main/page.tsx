"use client";
import React, { useState, useRef, useEffect } from 'react';
import { Trash2, Download, Upload, Type, Image as ImageIcon, Move } from 'lucide-react';

// Types
interface ElementStyle {
  position?: string;
  top?: string;
  left?: string;
  fontSize?: string;
  color?: string;
  fontWeight?: string;
  width?: string;
  height?: string;
}

interface EditableElement {
  id: string;
  type: string;
  content: string;
  style: ElementStyle;
  attributes: Record<string, string>;
}

const HTMLPosterEditor = () => {
  const [htmlContent, setHtmlContent] = useState('');
  const [selectedElementId, setSelectedElementId] = useState<string | null>(null);
  const [elements, setElements] = useState<EditableElement[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const [showImportModal, setShowImportModal] = useState(true);
  const stageRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Load sample HTML on mount
  useEffect(() => {
    const sampleHTML = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<title>Sample Poster</title>
<style>
body { margin: 0; padding: 0; }
.poster {
width: 720px; height: 720px; position: relative;
background: #f3f4f6; overflow: hidden; font-family: sans-serif;
}
.title {
position: absolute; top: 80px; left: 40px;
font-size: 48px; font-weight: bold; color: #111827;
}
.subtitle {
position: absolute; top: 160px; left: 40px;
font-size: 20px; color: #374151;
}
.hero {
position: absolute; bottom: 0; right: 0; width: 380px; height: 380px;
object-fit: cover; border-top-left-radius: 16px;
}
</style>
</head>
<body>
<div class="poster">
<h1 class="title">Summer Sale</h1>
<p class="subtitle">Up to <strong>50% off</strong> on select items!</p>
<img class="hero" src="https://images.unsplash.com/photo-1520975922284-7bcd4290b0e1?q=80&w=1200&auto=format&fit=crop" alt="Model" />
</div>
</body>
</html>`;
    setHtmlContent(sampleHTML);
  }, []);

  // Parse HTML and extract elements
  const parseHTML = (html: string) => {
    const parser = new DOMParser();
    const doc = parser.parseFromString(html, 'text/html');
    const posterDiv = doc.querySelector('.poster') || doc.body;
    
    const extractedElements: EditableElement[] = [];
    let idCounter = 0;

    const traverse = (node: Node) => {
      if (node.nodeType === Node.ELEMENT_NODE) {
        const element = node as HTMLElement;
        const tagName = element.tagName.toLowerCase();
        
        if (tagName !== 'style' && tagName !== 'script' && tagName !== 'meta' && tagName !== 'title') {
          const computedStyle = element.getAttribute('style') || '';
          const className = element.getAttribute('class') || '';
          
          // Parse inline styles
          const styleObj: ElementStyle = {};
          if (computedStyle) {
            computedStyle.split(';').forEach(rule => {
              const [key, value] = rule.split(':').map(s => s.trim());
              if (key && value) {
                const camelKey = key.replace(/-([a-z])/g, g => g[1].toUpperCase());
                styleObj[camelKey as keyof ElementStyle] = value;
              }
            });
          }

          const id = `element-${idCounter++}`;
          element.setAttribute('data-element-id', id);

          const elementData: EditableElement = {
            id,
            type: tagName,
            content: element.textContent || '',
            style: styleObj,
            attributes: {
              class: className,
              ...(tagName === 'img' ? {
                src: element.getAttribute('src') || '',
                alt: element.getAttribute('alt') || '',
                width: element.getAttribute('width') || '',
                height: element.getAttribute('height') || ''
              } : {})
            }
          };

          extractedElements.push(elementData);
        }

        Array.from(element.childNodes).forEach(traverse);
      }
    };

    traverse(posterDiv);
    setElements(extractedElements);
    
    // Return the poster HTML
    return posterDiv.outerHTML;
  };

  // Import HTML
  const handleImportHTML = (html: string) => {
    try {
      const processedHTML = parseHTML(html);
      setHtmlContent(html);
      setShowImportModal(false);
    } catch (error) {
      alert('Error parsing HTML. Please check the format.');
    }
  };

  // File upload
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (event) => {
        const content = event.target?.result as string;
        handleImportHTML(content);
      };
      reader.readAsText(file);
    }
  };

  // Element selection
  const handleElementClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    const target = e.target as HTMLElement;
    const elementId = target.getAttribute('data-element-id');
    if (elementId) {
      setSelectedElementId(elementId);
    }
  };

  // Deselect
  const handleStageClick = () => {
    setSelectedElementId(null);
  };

  // Get selected element
  const selectedElement = elements.find(el => el.id === selectedElementId);

  // Update element
  const updateElement = (id: string, updates: Partial<EditableElement>) => {
    setElements(prev => prev.map(el => 
      el.id === id ? { ...el, ...updates } : el
    ));

    // Update DOM
    if (stageRef.current) {
      const domElement = stageRef.current.querySelector(`[data-element-id="${id}"]`) as HTMLElement;
      if (domElement) {
        if (updates.content !== undefined && domElement.tagName !== 'IMG') {
          domElement.textContent = updates.content;
        }
        if (updates.style) {
          Object.assign(domElement.style, updates.style);
        }
        if (updates.attributes && domElement.tagName === 'IMG') {
          Object.entries(updates.attributes).forEach(([key, value]) => {
            domElement.setAttribute(key, value);
          });
        }
      }
    }
  };

  // Delete element
  const handleDelete = () => {
    if (selectedElementId) {
      setElements(prev => prev.filter(el => el.id !== selectedElementId));
      if (stageRef.current) {
        const domElement = stageRef.current.querySelector(`[data-element-id="${selectedElementId}"]`);
        domElement?.remove();
      }
      setSelectedElementId(null);
    }
  };

  // Keyboard handler
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Delete' && selectedElementId) {
        handleDelete();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedElementId]);

  // Add new element
  const addTextElement = () => {
    const id = `element-${Date.now()}`;
    const newElement: EditableElement = {
      id,
      type: 'p',
      content: 'New Text',
      style: {
        position: 'absolute',
        top: '50px',
        left: '50px',
        fontSize: '24px',
        color: '#000000'
      },
      attributes: {}
    };
    setElements(prev => [...prev, newElement]);

    // Add to DOM
    setTimeout(() => {
      if (stageRef.current) {
        const p = document.createElement('p');
        p.setAttribute('data-element-id', id);
        p.textContent = 'New Text';
        Object.assign(p.style, newElement.style);
        const poster = stageRef.current.querySelector('.poster') || stageRef.current;
        poster.appendChild(p);
        setSelectedElementId(id);
      }
    }, 0);
  };

  const addImageElement = () => {
    const id = `element-${Date.now()}`;
    const newElement: EditableElement = {
      id,
      type: 'img',
      content: '',
      style: {
        position: 'absolute',
        top: '100px',
        left: '100px',
        width: '200px',
        height: '200px'
      },
      attributes: {
        src: 'https://via.placeholder.com/200',
        alt: 'New Image'
      }
    };
    setElements(prev => [...prev, newElement]);

    // Add to DOM
    setTimeout(() => {
      if (stageRef.current) {
        const img = document.createElement('img');
        img.setAttribute('data-element-id', id);
        img.src = newElement.attributes.src;
        img.alt = newElement.attributes.alt || '';
        Object.assign(img.style, newElement.style);
        const poster = stageRef.current.querySelector('.poster') || stageRef.current;
        poster.appendChild(img);
        setSelectedElementId(id);
      }
    }, 0);
  };

  // Drag handlers
  const handleMouseDown = (e: React.MouseEvent) => {
    if (selectedElementId && e.target instanceof HTMLElement) {
      const elementId = e.target.getAttribute('data-element-id');
      if (elementId === selectedElementId) {
        setIsDragging(true);
        setDragStart({ x: e.clientX, y: e.clientY });
        e.preventDefault();
      }
    }
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (isDragging && selectedElementId) {
      const deltaX = e.clientX - dragStart.x;
      const deltaY = e.clientY - dragStart.y;

      const element = elements.find(el => el.id === selectedElementId);
      if (element) {
        const currentTop = parseInt(element.style.top || '0');
        const currentLeft = parseInt(element.style.left || '0');

        updateElement(selectedElementId, {
          style: {
            ...element.style,
            position: 'absolute',
            top: `${currentTop + deltaY}px`,
            left: `${currentLeft + deltaX}px`
          }
        });

        setDragStart({ x: e.clientX, y: e.clientY });
      }
    }
  };

  const handleMouseUp = () => {
    setIsDragging(false);
  };

  // Export HTML
  const handleExport = () => {
    if (stageRef.current) {
      const clone = stageRef.current.cloneNode(true) as HTMLElement;
      
      // Remove selection indicators
      clone.querySelectorAll('[data-element-id]').forEach(el => {
        (el as HTMLElement).style.outline = 'none';
      });

      const exportHTML = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta data-generated-by="editable-html-poster" />
<title>Edited Poster</title>
<style>
body { margin: 0; padding: 0; display: flex; justify-content: center; align-items: center; min-height: 100vh; background: #e5e7eb; }
</style>
</head>
<body>
${clone.innerHTML}
</body>
</html>`;

      const blob = new Blob([exportHTML], { type: 'text/html' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'edited-poster.html';
      a.click();
      URL.revokeObjectURL(url);
    }
  };

  return (
    <div className="w-full h-screen bg-gray-100 flex flex-col">
      {/* Import Modal */}
      {showImportModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 max-w-2xl w-full mx-4">
            <h2 className="text-2xl text-gray-900 font-bold mb-4">Import HTML</h2>
            <div className="space-y-4">
              <div>
                <label className="block text-sm text-gray-900 font-medium mb-2">Upload HTML File</label>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".html"
                  onChange={handleFileUpload}
                  className="block w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded file:border-0 file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100"
                />
              </div>
              <div className="text-center text-gray-500">OR</div>
              <div>
                <label className="block text-gray-900 text-sm font-medium mb-2">Paste HTML Content</label>
                <textarea
                  className="w-full text-gray-500 h-48 p-3 border rounded font-mono text-sm"
                  placeholder="Paste your HTML here..."
                  onChange={(e) => setHtmlContent(e.target.value)}
                  value={htmlContent}
                />
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() => handleImportHTML(htmlContent)}
                  className="flex-1 bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700"
                >
                  Import & Edit
                </button>
                <button
                  onClick={() => setShowImportModal(false)}
                  className="px-4 text-gray-900 py-2 border rounded hover:bg-gray-50"
                >
                  Use Sample
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Toolbar */}
      <div className="bg-gray-50 text-gray-500 border-b p-4 flex items-center gap-2 flex-wrap">
        <button
          onClick={() => setShowImportModal(true)}
          className="flex items-center gap-2 px-4 py-2 bg-blue-50 text-blue-700 rounded hover:bg-blue-100"
        >
          <Upload size={18} />
          Import
        </button>   
        <div className="w-px h-8 bg-gray-300" />
        <button
          onClick={addTextElement}
          className="flex items-center gap-2 px-4 py-2 bg-purple-50 text-purple-700 rounded hover:bg-purple-100"
        >
          <Type size={18} />
          Add Text
        </button>
        <button
          onClick={addImageElement}
          className="flex items-center gap-2 px-4 py-2 bg-indigo-50 text-indigo-700 rounded hover:bg-indigo-100"
        >
          <ImageIcon size={18} />
          Add Image
        </button>
        <div className="w-px h-8 bg-gray-300" />
        <button
          onClick={handleDelete}
          disabled={!selectedElementId}
          className="flex items-center gap-2 px-4 py-2 bg-red-50 text-red-600 rounded hover:bg-red-100 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <Trash2 size={18} />
          Delete
        </button>
        <div className="flex-1" />
        <button
          onClick={handleExport}
          className="flex items-center gap-2 px-4 py-2 bg-emerald-600 text-white rounded hover:bg-emerald-700 shadow-sm"
        >
          <Download size={18} />
          Export HTML
        </button>
      </div>

      {/* Main Content */}
      <div className="flex-1 flex overflow-hidden">
        {/* Canvas Area */}
        <div className="flex-1 flex items-center justify-center p-8 overflow-auto">
          <div
            ref={stageRef}
            className="relative bg-white shadow-2xl"
            style={{ width: '720px', height: '720px', cursor: isDragging ? 'move' : 'default' }}
            onClick={handleStageClick}
            onMouseDown={handleMouseDown}
            onMouseMove={handleMouseMove}
            onMouseUp={handleMouseUp}
            onMouseLeave={handleMouseUp}
            dangerouslySetInnerHTML={{ __html: htmlContent.match(/<body[^>]*>([\s\S]*)<\/body>/)?.[1] || htmlContent }}
          />
          <style jsx global>{`
            [data-element-id] {
              cursor: pointer;
            }
            [data-element-id="${selectedElementId}"] {
              outline: 2px solid #3b82f6 !important;
              outline-offset: 2px;
            }
          `}</style>
        </div>

        {/* Properties Panel */}
        <div className="w-80 bg-gray-50 border-l p-4 text-gray-500 overflow-auto">
          <h3 className="font-bold text-lg mb-4 text-gray-800">Properties</h3>
          
          {selectedElement ? (
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-1 text-gray-700">Element Type</label>
                <input
                  type="text"
                  value={selectedElement.type.toUpperCase()}
                  disabled
                  className="w-full px-3 py-2 border rounded bg-gray-100 text-gray-600"
                />
              </div>

              {selectedElement.type === 'img' ? (
                <>
                  <div>
                    <label className="block text-sm font-medium mb-1">Image URL</label>
                    <input
                      type="text"
                      value={selectedElement.attributes.src || ''}
                      onChange={(e) => updateElement(selectedElement.id, {
                        attributes: { ...selectedElement.attributes, src: e.target.value }
                      })}
                      className="w-full px-3 py-2 border rounded"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium mb-1">Alt Text</label>
                    <input
                      type="text"
                      value={selectedElement.attributes.alt || ''}
                      onChange={(e) => updateElement(selectedElement.id, {
                        attributes: { ...selectedElement.attributes, alt: e.target.value }
                      })}
                      className="w-full px-3 py-2 border rounded"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-sm font-medium mb-1">Width</label>
                      <input
                        type="text"
                        value={selectedElement.style.width || ''}
                        onChange={(e) => updateElement(selectedElement.id, {
                          style: { ...selectedElement.style, width: e.target.value }
                        })}
                        className="w-full px-3 py-2 border rounded"
                        placeholder="auto"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium mb-1">Height</label>
                      <input
                        type="text"
                        value={selectedElement.style.height || ''}
                        onChange={(e) => updateElement(selectedElement.id, {
                          style: { ...selectedElement.style, height: e.target.value }
                        })}
                        className="w-full px-3 py-2 border rounded"
                        placeholder="auto"
                      />
                    </div>
                  </div>
                </>
              ) : (
                <>
                  <div>
                    <label className="block text-sm font-medium mb-1">Text Content</label>
                    <textarea
                      value={selectedElement.content}
                      onChange={(e) => updateElement(selectedElement.id, { content: e.target.value })}
                      className="w-full px-3 py-2 border rounded"
                      rows={3}
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium mb-1">Font Size</label>
                    <input
                      type="text"
                      value={selectedElement.style.fontSize || ''}
                      onChange={(e) => updateElement(selectedElement.id, {
                        style: { ...selectedElement.style, fontSize: e.target.value }
                      })}
                      className="w-full px-3 py-2 border rounded"
                      placeholder="16px"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium mb-1">Color</label>
                    <input
                      type="color"
                      value={selectedElement.style.color || '#000000'}
                      onChange={(e) => updateElement(selectedElement.id, {
                        style: { ...selectedElement.style, color: e.target.value }
                      })}
                      className="w-full h-10 border rounded"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium mb-1">Font Weight</label>
                    <select
                      value={selectedElement.style.fontWeight || 'normal'}
                      onChange={(e) => updateElement(selectedElement.id, {
                        style: { ...selectedElement.style, fontWeight: e.target.value }
                      })}
                      className="w-full px-3 py-2 border rounded"
                    >
                      <option value="normal">Normal</option>
                      <option value="bold">Bold</option>
                      <option value="lighter">Lighter</option>
                      <option value="bolder">Bolder</option>
                    </select>
                  </div>
                </>
              )}

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-sm font-medium mb-1">Top</label>
                  <input
                    type="text"
                    value={selectedElement.style.top || ''}
                    onChange={(e) => updateElement(selectedElement.id, {
                      style: { ...selectedElement.style, top: e.target.value, position: 'absolute' }
                    })}
                    className="w-full px-3 py-2 border rounded"
                    placeholder="0px"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">Left</label>
                  <input
                    type="text"
                    value={selectedElement.style.left || ''}
                    onChange={(e) => updateElement(selectedElement.id, {
                      style: { ...selectedElement.style, left: e.target.value, position: 'absolute' }
                    })}
                    className="w-full px-3 py-2 border rounded"
                    placeholder="0px"
                  />
                </div>
              </div>
            </div>
          ) : (
            <div className="text-gray-500 text-center py-8">
              <Move size={48} className="mx-auto mb-2 opacity-30" />
              <p>Select an element to edit its properties</p>
            </div>
          )}
        </div>
      </div>

      {/* Status Bar */}
      <div className="bg-gray-50 border-t px-4 py-2 text-sm text-gray-700">
        {selectedElement ? (
          <span>Selected: {selectedElement.type.toUpperCase()} - Click and drag to move</span>
        ) : (
          <span>720 × 720 Canvas - Click an element to select</span>
        )}
      </div>
    </div>
  );
};

export default HTMLPosterEditor;