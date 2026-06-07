'use client'

import { useState } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Textarea } from "@/components/ui/textarea"
import { FileText, CheckCircle, AlertTriangle, Plus } from "lucide-react"

interface ChecklistItem {
  id: string
  description: string
  required: boolean
  receivedAt: Date | null
  notes: string | null
  category: string
}

interface EvidenceCardProps {
  checklistItems: ChecklistItem[]
  onUpdateItem: (itemId: string, received: boolean, notes?: string) => void
  onAddItem: (description: string, required: boolean) => void
  onGenerateSuggestions?: () => void
}

export function EvidenceCard({ 
  checklistItems, 
  onUpdateItem, 
  onAddItem,
  onGenerateSuggestions
}: EvidenceCardProps) {
  const [editingNotes, setEditingNotes] = useState<string | null>(null)
  const [noteText, setNoteText] = useState('')
  const [addingItem, setAddingItem] = useState(false)
  const [newItemText, setNewItemText] = useState('')
  const [newItemRequired, setNewItemRequired] = useState(false)

  const requiredItems = checklistItems.filter(item => item.required)
  const optionalItems = checklistItems.filter(item => !item.required)
  const completedRequired = requiredItems.filter(item => item.receivedAt).length
  const totalRequired = requiredItems.length

  const handleToggleReceived = (item: ChecklistItem) => {
    onUpdateItem(item.id, !item.receivedAt, item.notes || undefined)
  }

  const handleSaveNotes = (itemId: string) => {
    const item = checklistItems.find(i => i.id === itemId)
    if (item) {
      onUpdateItem(itemId, !!item.receivedAt, noteText)
    }
    setEditingNotes(null)
    setNoteText('')
  }

  const handleAddItem = () => {
    if (newItemText.trim()) {
      onAddItem(newItemText.trim(), newItemRequired)
      setNewItemText('')
      setNewItemRequired(false)
      setAddingItem(false)
    }
  }

  const getStatusIcon = () => {
    if (totalRequired === 0) return <FileText className="h-5 w-5 text-gray-400" />
    if (completedRequired === totalRequired) {
      return <CheckCircle className="h-5 w-5 text-green-500" />
    }
    return <AlertTriangle className="h-5 w-5 text-yellow-500" />
  }

  const getProgressBadge = () => {
    if (totalRequired === 0) return <Badge variant="outline">No items</Badge>
    
    const isComplete = completedRequired === totalRequired
    return (
      <Badge variant={isComplete ? 'default' : 'secondary'}>
        {completedRequired}/{totalRequired} Complete
      </Badge>
    )
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-2">
            {getStatusIcon()}
            <CardTitle>Evidence Checklist</CardTitle>
          </div>
          {getProgressBadge()}
        </div>
        <CardDescription>
          Required and supporting documents for assessment
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="space-y-6">
          
          {/* Required Items */}
          {requiredItems.length > 0 && (
            <div>
              <h4 className="font-medium text-sm mb-3 text-red-600">
                Required Documents ({completedRequired}/{totalRequired})
              </h4>
              <div className="space-y-3">
                {requiredItems.map((item) => (
                  <div key={item.id} className="border rounded p-3">
                    <div className="flex items-start space-x-3">
                      <Checkbox
                        checked={!!item.receivedAt}
                        onCheckedChange={() => handleToggleReceived(item)}
                        className="mt-1"
                      />
                      <div className="flex-1">
                        <p className={`text-sm ${item.receivedAt ? 'line-through text-gray-500' : 'text-gray-900'}`}>
                          {item.description}
                        </p>
                        {item.receivedAt && (
                          <p className="text-xs text-green-600 mt-1">
                            Received: {new Date(item.receivedAt).toLocaleDateString()}
                          </p>
                        )}
                        {item.notes && (
                          <p className="text-xs text-gray-600 mt-1 italic">
                            Note: {item.notes}
                          </p>
                        )}
                      </div>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setEditingNotes(item.id)
                          setNoteText(item.notes || '')
                        }}
                      >
                        Note
                      </Button>
                    </div>
                    
                    {editingNotes === item.id && (
                      <div className="mt-3 pt-3 border-t">
                        <Textarea
                          placeholder="Add notes about this document..."
                          value={noteText}
                          onChange={(e) => setNoteText(e.target.value)}
                          className="mb-2"
                        />
                        <div className="flex gap-2">
                          <Button size="sm" onClick={() => handleSaveNotes(item.id)}>
                            Save
                          </Button>
                          <Button 
                            size="sm" 
                            variant="outline" 
                            onClick={() => setEditingNotes(null)}
                          >
                            Cancel
                          </Button>
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Optional Items */}
          {optionalItems.length > 0 && (
            <div>
              <h4 className="font-medium text-sm mb-3 text-gray-600">
                Supporting Documents
              </h4>
              <div className="space-y-3">
                {optionalItems.map((item) => (
                  <div key={item.id} className="border rounded p-3 bg-gray-50">
                    <div className="flex items-start space-x-3">
                      <Checkbox
                        checked={!!item.receivedAt}
                        onCheckedChange={() => handleToggleReceived(item)}
                        className="mt-1"
                      />
                      <div className="flex-1">
                        <p className={`text-sm ${item.receivedAt ? 'line-through text-gray-500' : 'text-gray-700'}`}>
                          {item.description}
                        </p>
                        {item.receivedAt && (
                          <p className="text-xs text-green-600 mt-1">
                            Received: {new Date(item.receivedAt).toLocaleDateString()}
                          </p>
                        )}
                        {item.notes && (
                          <p className="text-xs text-gray-600 mt-1 italic">
                            Note: {item.notes}
                          </p>
                        )}
                      </div>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setEditingNotes(item.id)
                          setNoteText(item.notes || '')
                        }}
                      >
                        Note
                      </Button>
                    </div>
                    
                    {editingNotes === item.id && (
                      <div className="mt-3 pt-3 border-t">
                        <Textarea
                          placeholder="Add notes about this document..."
                          value={noteText}
                          onChange={(e) => setNoteText(e.target.value)}
                          className="mb-2"
                        />
                        <div className="flex gap-2">
                          <Button size="sm" onClick={() => handleSaveNotes(item.id)}>
                            Save
                          </Button>
                          <Button 
                            size="sm" 
                            variant="outline" 
                            onClick={() => setEditingNotes(null)}
                          >
                            Cancel
                          </Button>
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Generate Suggestions */}
          {checklistItems.length === 0 && onGenerateSuggestions && (
            <div className="border-t pt-4">
              <Button 
                variant="default" 
                size="sm" 
                onClick={onGenerateSuggestions}
                className="w-full"
              >
                Generate Evidence Suggestions
              </Button>
            </div>
          )}

          {/* Add New Item */}
          <div className="border-t pt-4">
            {!addingItem ? (
              <Button 
                variant="outline" 
                size="sm" 
                onClick={() => setAddingItem(true)}
                className="w-full"
              >
                <Plus className="h-4 w-4 mr-2" />
                Add Custom Evidence Item
              </Button>
            ) : (
              <div className="space-y-3">
                <Textarea
                  placeholder="Describe the evidence item..."
                  value={newItemText}
                  onChange={(e) => setNewItemText(e.target.value)}
                />
                <div className="flex items-center space-x-2">
                  <Checkbox
                    checked={newItemRequired}
                    onCheckedChange={(checked) => setNewItemRequired(!!checked)}
                  />
                  <label className="text-sm">Mark as required</label>
                </div>
                <div className="flex gap-2">
                  <Button size="sm" onClick={handleAddItem} disabled={!newItemText.trim()}>
                    Add Item
                  </Button>
                  <Button 
                    size="sm" 
                    variant="outline" 
                    onClick={() => {
                      setAddingItem(false)
                      setNewItemText('')
                      setNewItemRequired(false)
                    }}
                  >
                    Cancel
                  </Button>
                </div>
              </div>
            )}
          </div>

          {/* Summary */}
          {totalRequired > 0 && (
            <div className={`rounded p-3 ${
              completedRequired === totalRequired 
                ? 'bg-green-50 border border-green-200' 
                : 'bg-yellow-50 border border-yellow-200'
            }`}>
              <p className={`text-sm ${
                completedRequired === totalRequired ? 'text-green-700' : 'text-yellow-700'
              }`}>
                {completedRequired === totalRequired ? (
                  <><strong>All required documents received.</strong> Assessment can proceed.</>
                ) : (
                  <><strong>Outstanding:</strong> {totalRequired - completedRequired} required document(s) still needed.</>
                )}
              </p>
            </div>
          )}

        </div>
      </CardContent>
    </Card>
  )
}
