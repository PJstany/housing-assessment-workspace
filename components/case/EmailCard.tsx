'use client'

import { useState } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Mail, Send, Edit, Sparkles, Eye, Copy, Trash2 } from "lucide-react"

interface Email {
  id: string
  type: string
  subject: string
  bodyRaw: string
  bodyPolished: string | null
  sentAt: Date | null
  createdAt: Date
}

interface EmailCardProps {
  emails: Email[]
  assessment?: {
    localConnection: string
    band: string
  } | null
  onGenerateEmail: (type: 'noLocalConnection' | 'eligibleBandCOrR') => void
  onPolishEmail: (emailId: string, content: string) => void
  onSendEmail: (emailId: string) => void
  onDeleteEmail: (emailId: string) => void
  isLoading?: boolean
}

export function EmailCard({ 
  emails, 
  assessment,
  onGenerateEmail, 
  onPolishEmail, 
  onSendEmail,
  onDeleteEmail,
  isLoading 
}: EmailCardProps) {
  const [editingEmail, setEditingEmail] = useState<string | null>(null)
  const [editContent, setEditContent] = useState('')
  const [viewingEmail, setViewingEmail] = useState<string | null>(null)
  const [isPolishing, setIsPolishing] = useState<string | null>(null)

  // const latestEmail = emails[0]
  const canGenerateRefusal = assessment?.localConnection === 'fail'
  const canGenerateAcceptance = assessment?.localConnection === 'pass'

  const handleEditEmail = (email: Email) => {
    setEditingEmail(email.id)
    setEditContent(email.bodyPolished || email.bodyRaw)
  }

  const handleSaveEdit = () => {
    if (editingEmail) {
      onPolishEmail(editingEmail, editContent)
      setEditingEmail(null)
      setEditContent('')
    }
  }

  const handlePolish = async (email: Email) => {
    setIsPolishing(email.id)
    try {
      const response = await fetch('/api/gemini/explain', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: email.bodyRaw,
          instruction: "Polish this housing assessment email to be more professional and clear while maintaining all factual content and policy references"
        })
      })
      
      if (response.ok) {
        const data = await response.json()
        onPolishEmail(email.id, data.polishedText)
      }
    } catch (error) {
      console.error('Failed to polish email:', error)
    } finally {
      setIsPolishing(null)
    }
  }

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text)
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <Mail className="h-5 w-5 text-blue-500" />
            <CardTitle>Email Communications</CardTitle>
          </div>
          <Badge variant={emails.length > 0 ? 'default' : 'outline'}>
            {emails.length} Email{emails.length !== 1 ? 's' : ''}
          </Badge>
        </div>
        <CardDescription>
          Generate and manage assessment decision emails
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          
          {/* Generation Buttons */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Button
              variant="outline"
              onClick={() => onGenerateEmail('noLocalConnection')}
              disabled={!canGenerateRefusal || isLoading}
              className="justify-start"
            >
              <Mail className="h-4 w-4 mr-2" />
              Generate Refusal
            </Button>
            <Button
              variant="outline"
              onClick={() => onGenerateEmail('eligibleBandCOrR')}
              disabled={!canGenerateAcceptance || isLoading}
              className="justify-start"
            >
              <Mail className="h-4 w-4 mr-2" />
              Generate Acceptance
            </Button>
          </div>

          {!assessment && (
            <div className="text-center py-4 text-sm text-gray-500">
              Complete assessment to generate emails
            </div>
          )}

          {/* Email List */}
          {emails.length > 0 && (
            <div className="space-y-3">
              <h4 className="font-medium text-sm">Generated Emails</h4>
              {emails.map((email) => (
                <div key={email.id} className="border rounded p-4">
                  <div className="flex justify-between items-start mb-2">
                    <div>
                      <h5 className="font-medium text-sm">{email.subject}</h5>
                      <p className="text-xs text-gray-500">
                        {email.type === 'noLocalConnection' ? 'Refusal' : 'Acceptance'} • 
                        Created {new Date(email.createdAt).toLocaleDateString()}
                        {email.sentAt && (
                          <> • Sent {new Date(email.sentAt).toLocaleDateString()}</>
                        )}
                      </p>
                    </div>
                    <div className="flex gap-1">
                      {email.sentAt ? (
                        <Badge variant="default">Sent</Badge>
                      ) : (
                        <Badge variant="outline">Draft</Badge>
                      )}
                    </div>
                  </div>

                  <div className="flex gap-2 flex-wrap">
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => setViewingEmail(
                        viewingEmail === email.id ? null : email.id
                      )}
                    >
                      <Eye className="h-3 w-3 mr-1" />
                      {viewingEmail === email.id ? 'Hide' : 'View'}
                    </Button>
                    
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => handleEditEmail(email)}
                    >
                      <Edit className="h-3 w-3 mr-1" />
                      Edit
                    </Button>
                    
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => handlePolish(email)}
                      disabled={isPolishing === email.id}
                    >
                      <Sparkles className="h-3 w-3 mr-1" />
                      {isPolishing === email.id ? 'Polishing...' : 'Polish'}
                    </Button>
                    
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => copyToClipboard(email.bodyPolished || email.bodyRaw)}
                    >
                      <Copy className="h-3 w-3 mr-1" />
                      Copy
                    </Button>
                    
                    <Dialog>
                      <DialogTrigger asChild>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="text-red-600 hover:text-red-700"
                        >
                          <Trash2 className="h-3 w-3 mr-1" />
                          Delete
                        </Button>
                      </DialogTrigger>
                      <DialogContent>
                        <DialogHeader>
                          <DialogTitle>Delete Email</DialogTitle>
                          <DialogDescription>
                            Are you sure you want to delete this email? This action cannot be undone.
                          </DialogDescription>
                        </DialogHeader>
                        <DialogFooter>
                          <Button variant="outline" onClick={() => {}}>
                            Cancel
                          </Button>
                          <Button 
                            variant="destructive" 
                            onClick={() => onDeleteEmail(email.id)}
                          >
                            Delete
                          </Button>
                        </DialogFooter>
                      </DialogContent>
                    </Dialog>
                    
                    {!email.sentAt && (
                      <Button
                        size="sm"
                        onClick={() => onSendEmail(email.id)}
                      >
                        <Send className="h-3 w-3 mr-1" />
                        Mark Sent
                      </Button>
                    )}
                  </div>

                  {/* Email Content View */}
                  {viewingEmail === email.id && (
                    <div className="mt-4 pt-4 border-t">
                      <div className="bg-gray-50 rounded p-3 max-h-60 overflow-y-auto">
                        <div 
                          className="text-sm"
                          dangerouslySetInnerHTML={{ 
                            __html: email.bodyPolished || email.bodyRaw 
                          }}
                        />
                      </div>
                      {email.bodyPolished && email.bodyRaw !== email.bodyPolished && (
                        <div className="mt-2 text-xs text-green-600">
                          ✨ This email has been polished by AI
                        </div>
                      )}
                    </div>
                  )}

                  {/* Email Editing */}
                  {editingEmail === email.id && (
                    <div className="mt-4 pt-4 border-t">
                      <Textarea
                        value={editContent}
                        onChange={(e) => setEditContent(e.target.value)}
                        className="min-h-[200px] mb-3"
                        placeholder="Edit email content..."
                      />
                      <div className="flex gap-2">
                        <Button size="sm" onClick={handleSaveEdit}>
                          Save Changes
                        </Button>
                        <Button 
                          size="sm" 
                          variant="outline" 
                          onClick={() => {
                            setEditingEmail(null)
                            setEditContent('')
                          }}
                        >
                          Cancel
                        </Button>
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}

        </div>
      </CardContent>
    </Card>
  )
}
