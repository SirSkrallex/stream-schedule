// src/useStreamData.js
//
// Drop-in replacement for all the useState arrays in App.jsx.
// Provides the same state + handlers, but reads/writes from Supabase
// and subscribes to real-time changes so every viewer's screen
// updates live when you make changes in Streamer Mode.
//
// USAGE in App.jsx — replace the top of the App() function with:
//
//   const {
//     schedule, specialEvents, plannedGames, comments,
//     handleSave, handleStatusChange, handleDelete,
//     handleEventSave, handleEventStatusChange, handleEventDelete, handleOptIn,
//     handleGameSave, handleGameDelete,
//     handleAddComment, handleDeleteComment, handleToggleReaction,
//     loading
//   } = useStreamData();
//

import { useState, useEffect, useCallback } from 'react'
import { supabase } from './supabase'

export function useStreamData() {
  const [schedule, setSchedule]           = useState([])
  const [specialEvents, setSpecialEvents] = useState([])
  const [plannedGames, setPlannedGames]   = useState([])
  const [comments, setComments]           = useState({})
  const [loading, setLoading]             = useState(true)

  // ── Initial load ──────────────────────────────────────────────────
  useEffect(() => {
    async function load() {
      setLoading(true)
      const [{ data: streams }, { data: events }, { data: games }, { data: cmts }] =
        await Promise.all([
          supabase.from('streams').select('*').order('created_at'),
          supabase.from('special_events').select('*').order('created_at'),
          supabase.from('planned_games').select('*').order('created_at'),
          supabase.from('comments').select('*').order('created_at'),
        ])

      setSchedule((streams || []).map(r => ({ ...r.data, id: r.id })))
      setSpecialEvents((events || []).map(r => ({ ...r.data, id: r.id, optIns: r.opt_ins || [] })))
      setPlannedGames((games || []).map(r => ({ ...r.data, id: r.id })))

      // Group comments by stream_id
      const grouped = {}
      ;(cmts || []).forEach(c => {
        if (!grouped[c.stream_id]) grouped[c.stream_id] = []
        grouped[c.stream_id].push({
          id: c.id,
          streamId: c.stream_id,
          author: c.author,
          text: c.text,
          ts: new Date(c.created_at).getTime(),
          reactions: c.reactions || {},
        })
      })
      setComments(grouped)
      setLoading(false)
    }
    load()
  }, [])

  // ── Real-time subscriptions ────────────────────────────────────────
  // Every connected viewer sees changes immediately — no refresh needed.
  useEffect(() => {
    const streamsChannel = supabase
      .channel('streams-changes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'streams' }, () => {
        supabase.from('streams').select('*').order('created_at')
          .then(({ data }) => setSchedule((data || []).map(r => ({ ...r.data, id: r.id }))))
      })
      .subscribe()

    const eventsChannel = supabase
      .channel('events-changes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'special_events' }, () => {
        supabase.from('special_events').select('*').order('created_at')
          .then(({ data }) => setSpecialEvents((data || []).map(r => ({ ...r.data, id: r.id, optIns: r.opt_ins || [] }))))
      })
      .subscribe()

    const gamesChannel = supabase
      .channel('games-changes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'planned_games' }, () => {
        supabase.from('planned_games').select('*').order('created_at')
          .then(({ data }) => setPlannedGames((data || []).map(r => ({ ...r.data, id: r.id }))))
      })
      .subscribe()

    const commentsChannel = supabase
      .channel('comments-changes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'comments' }, () => {
        supabase.from('comments').select('*').order('created_at')
          .then(({ data }) => {
            const grouped = {}
            ;(data || []).forEach(c => {
              if (!grouped[c.stream_id]) grouped[c.stream_id] = []
              grouped[c.stream_id].push({
                id: c.id, streamId: c.stream_id, author: c.author,
                text: c.text, ts: new Date(c.created_at).getTime(), reactions: c.reactions || {},
              })
            })
            setComments(grouped)
          })
      })
      .subscribe()

    return () => {
      supabase.removeChannel(streamsChannel)
      supabase.removeChannel(eventsChannel)
      supabase.removeChannel(gamesChannel)
      supabase.removeChannel(commentsChannel)
    }
  }, [])

  // ── Stream handlers ────────────────────────────────────────────────
  const handleSave = useCallback(async (form) => {
    const { multiDays, ...base } = form

    if (form.id && typeof form.id === 'string') {
      // Edit existing — update by uuid
      await supabase.from('streams').update({ data: base }).eq('id', form.id)
    } else if (multiDays && multiDays.length > 0) {
      // Multi-day: insert one row per day
      const rows = multiDays.map(day => ({ data: { ...base, day, multiDays: undefined } }))
      await supabase.from('streams').insert(rows)
    } else {
      // New single stream
      await supabase.from('streams').insert([{ data: { ...base, multiDays: undefined } }])
    }
  }, [])

  const handleStatusChange = useCallback(async (id, status) => {
    const stream = schedule.find(s => s.id === id)
    if (!stream) return
    await supabase.from('streams').update({ data: { ...stream, status } }).eq('id', id)
  }, [schedule])

  const handleDelete = useCallback(async (id) => {
    await supabase.from('streams').delete().eq('id', id)
    await supabase.from('comments').delete().eq('stream_id', id)
  }, [])

  // ── Special event handlers ─────────────────────────────────────────
  const handleEventSave = useCallback(async (form) => {
    if (form.id && typeof form.id === 'string') {
      const existing = specialEvents.find(e => e.id === form.id)
      await supabase.from('special_events').update({
        data: form,
        opt_ins: existing?.optIns || [],
      }).eq('id', form.id)
    } else {
      await supabase.from('special_events').insert([{ data: form, opt_ins: [] }])
    }
  }, [specialEvents])

  const handleEventStatusChange = useCallback(async (id, status) => {
    const event = specialEvents.find(e => e.id === id)
    if (!event) return
    await supabase.from('special_events').update({ data: { ...event, status } }).eq('id', id)
  }, [specialEvents])

  const handleEventDelete = useCallback(async (id) => {
    await supabase.from('special_events').delete().eq('id', id)
  }, [])

  const handleOptIn = useCallback(async (eventId, viewerId) => {
    const event = specialEvents.find(e => e.id === eventId)
    if (!event) return
    const has = (event.optIns || []).includes(viewerId)
    const newOptIns = has
      ? event.optIns.filter(v => v !== viewerId)
      : [...(event.optIns || []), viewerId]
    await supabase.from('special_events').update({ opt_ins: newOptIns }).eq('id', eventId)
  }, [specialEvents])

  // ── Planned game handlers ──────────────────────────────────────────
  const handleGameSave = useCallback(async (form) => {
    if (form.id && typeof form.id === 'string') {
      await supabase.from('planned_games').update({ data: form }).eq('id', form.id)
    } else {
      await supabase.from('planned_games').insert([{ data: form }])
    }
  }, [])

  const handleGameDelete = useCallback(async (id) => {
    await supabase.from('planned_games').delete().eq('id', id)
  }, [])

  // ── Comment handlers ───────────────────────────────────────────────
  const handleAddComment = useCallback(async (streamId, comment) => {
    await supabase.from('comments').insert([{
      stream_id: streamId,
      author: comment.author,
      text: comment.text,
      reactions: {},
    }])
  }, [])

  const handleDeleteComment = useCallback(async (streamId, commentId) => {
    await supabase.from('comments').delete().eq('id', commentId)
  }, [])

  const handleToggleReaction = useCallback(async (streamId, commentId, emoji, viewerId) => {
    // Optimistic update locally first for instant feel
    setComments(c => ({
      ...c,
      [streamId]: (c[streamId] || []).map(cm => {
        if (cm.id !== commentId) return cm
        const existing = cm.reactions[emoji] || []
        const updated = existing.includes(viewerId)
          ? existing.filter(x => x !== viewerId)
          : [...existing, viewerId]
        return { ...cm, reactions: { ...cm.reactions, [emoji]: updated } }
      }),
    }))
    // Then persist to DB
    const comment = (comments[streamId] || []).find(c => c.id === commentId)
    if (!comment) return
    const existing = comment.reactions[emoji] || []
    const updated = existing.includes(viewerId)
      ? existing.filter(x => x !== viewerId)
      : [...existing, viewerId]
    await supabase.from('comments').update({
      reactions: { ...comment.reactions, [emoji]: updated },
    }).eq('id', commentId)
  }, [comments])

  return {
    schedule, specialEvents, plannedGames, comments, loading,
    handleSave, handleStatusChange, handleDelete,
    handleEventSave, handleEventStatusChange, handleEventDelete, handleOptIn,
    handleGameSave, handleGameDelete,
    handleAddComment, handleDeleteComment, handleToggleReaction,
  }
}
