Imports MySql.Data.MySqlClient

Public Class FrmVolumes
    Dim ActiveFilters(10) As String
    Dim dtVolumesScenarios As New DataTable
    Dim dtVolumes As New DataTable
    Dim dtVolumesQty As New DataTable
    Dim dtVolumesQtyFilter As New DataTable
    Dim conString As String = ""
    Const ComillaSimple = "'"
    Const Coma = ","
    Dim RowId As Integer
    Dim ColumnId As Integer
    Private Sub FrmVolumes_Load(sender As Object, e As EventArgs) Handles Me.Load
        FillToolTip()
        LoadVolumesScenarios()
    End Sub
    Private Sub FillToolTip()
        ToolTip1.SetToolTip(bttAddVehicle, "Create new Vehicle/Plant")
        ToolTip1.SetToolTip(bttAddVolumes, "Add new volumes to internal Vehicle/Plant")
    End Sub

    Private Sub LoadVolumesScenarios()
        Dim conString As String = ""
        Using con As New MySqlConnection(conString)
            Using cmd As New MySqlCommand("SELECT DISTINCT DateImported FROM VolumesSource", con)
                cmd.CommandType = CommandType.Text
                Using sda As New MySqlDataAdapter(cmd)
                    dtVolumesScenarios.Clear()
                    cbVolumesScenarios.Items.Clear()
                    sda.Fill(dtVolumesScenarios)
                    For i = 0 To dtVolumesScenarios.Rows.Count - 1
                        Dim row As DataRow = dtVolumesScenarios.Rows(i)
                        cbVolumesScenarios.Items.Add(row("DateImported"))
                    Next
                End Using
            End Using
        End Using
    End Sub
    Private Sub get_dtVolumes()
        'Using cmd As New MySqlCommand("SELECT * FROM VehicleTable " _
        '                                            & " WHERE VehicleTable.VehicleId IN " _
        '                                                & " (SELECT VehicleId FROM VolumesSource  " _
        '                                                    & " WHERE DateImported = " & ComillaSimple & DateImported.ToString("yyyy-MM-dd") & ComillaSimple & ")" _
        '                                                & "", con)
        Try
            Dim DateImported = CDate(cbVolumesScenarios.SelectedItem)
            Using con As New MySqlConnection(conString)
                Using cmd As New MySqlCommand("SELECT * FROM VehicleTable " _
                                                    & " ORDER BY VehicleId " _
                                                        & "", con)

                    cmd.CommandType = CommandType.Text
                    Using sda As New MySqlDataAdapter(cmd)
                        dtVolumes.Clear()
                        sda.Fill(dtVolumes)
                    End Using
                End Using
            End Using
            If (dtVolumes.Rows.Count > 0) Then
                dgvVolumes.DataSource = dtVolumes
                FormatCells_dgvVolumes()
            End If
        Catch ex As Exception
            MsgBox(ex.Message, MessageBoxIcon.Error)
        End Try
    End Sub

    Private Sub FormatCells_dgvVolumes()
        dgvVolumes.ClipboardCopyMode = DataGridViewClipboardCopyMode.EnableWithAutoHeaderText
        For Each col As DataGridViewColumn In dgvVolumes.Columns
            If col.Name Like "*Id*" Then
                col.ReadOnly = True
            End If
        Next
    End Sub
    Private Sub FormatCells_dgvVolumesQty()
        dgvVolumesQty.ClipboardCopyMode = DataGridViewClipboardCopyMode.EnableWithAutoHeaderText
        For Each col As DataGridViewColumn In dgvVolumesQty.Columns
            If col.Name Like "*Id*" Then
                col.Visible = False
            End If
        Next
    End Sub



    Private Sub bttSearch_Click(sender As Object, e As EventArgs) Handles bttSearch.Click

        Dim FindCell As Boolean = False

        'Mirar si el valor esta en la fila seleccionada, si esta buscar despues
        If (txtSearch.Text <> "" And dgvVolumes.CurrentRow IsNot Nothing) Then
            Dim InitialRow As Int16 = dgvVolumes.CurrentRow.Index
            'Buscamos por debajo de la fila seleccionada
            For i = InitialRow + 1 To dgvVolumes.RowCount - 1
                Dim Row As DataGridViewRow = dgvVolumes.Rows(i)
                For Each Cell As DataGridViewCell In Row.Cells
                    If Cell.Value IsNot Nothing Then
                        If Cell.Value.ToString.ToUpper Like txtSearch.Text.ToUpper Then
                            FindCell = True
                            dgvVolumes.CurrentCell = Cell
                            Exit For
                        End If
                    End If

                Next
                If (FindCell) Then
                    Exit For
                End If
            Next
            'Si no hemo encontrado nada buscamos por encima de la fila seleccionanda
            If (FindCell = False) Then
                For i = 0 To InitialRow
                    Dim Row As DataGridViewRow = dgvVolumes.Rows(i)
                    For Each Cell As DataGridViewCell In Row.Cells
                        If Cell.Value IsNot Nothing Then
                            If Cell.Value.ToString.ToUpper Like txtSearch.Text.ToUpper Then
                                FindCell = True
                                dgvVolumes.CurrentCell = Cell
                                Exit For
                            End If
                        End If
                    Next
                    If (FindCell) Then
                        Exit For
                    End If
                Next
            End If
            If (FindCell) Then
                update_dgvVolumesQty(dgvVolumes.CurrentRow.Index)
            End If
        End If

    End Sub


    Private Sub dgvVolumes_MouseClick(sender As Object, e As MouseEventArgs) Handles dgvVolumes.MouseClick
        If e.Button = MouseButtons.Right Then
            Dim menu = New System.Windows.Forms.ContextMenuStrip()
            RowId = dgvVolumes.HitTest(e.X, e.Y).RowIndex
            ColumnId = dgvVolumes.HitTest(e.X, e.Y).ColumnIndex
            If (RowId > -1) Then
                menu.Items.Add("Filter").Name = "Filter"
                menu.Items.Add("Undo Last Filter").Name = "Undo Last Filter"
                menu.Items.Add("Undo All Filters").Name = "Undo All Filters"
            End If
            menu.Show(dgvVolumes, e.X, e.Y)
            RemoveHandler menu.ItemClicked, AddressOf MenuClick
            AddHandler menu.ItemClicked, AddressOf MenuClick
        End If
    End Sub

    Private Sub MenuClick(sender As Object, e As ToolStripItemClickedEventArgs)
        Select Case e.ClickedItem.Name.ToString
            Case "Filter"
                Dim LastFilter As Integer
                For LastFilter = 0 To ActiveFilters.GetUpperBound(0)
                    If (ActiveFilters(LastFilter) = "") Then
                        Exit For
                    End If
                Next
                ActiveFilters(LastFilter) = dgvVolumes.Columns(ColumnId).Name & " = " & ComillaSimple & dgvVolumes.Rows(RowId).Cells(ColumnId).Value.ToString & ComillaSimple

                Dim BindFilter As String = ActiveFilters(0)
                Dim i As Integer = 1
                Do While ActiveFilters(i) <> Nothing And i < ActiveFilters.GetUpperBound(0)
                    BindFilter += " AND " & ActiveFilters(i)
                    i += 1
                Loop
                Dim bsFiltery As New BindingSource
                bsFiltery.DataSource = dtVolumes
                bsFiltery.Filter = BindFilter


                If (dgvVolumes.RowCount = 0) Then
                    dgvVolumes.DataSource = bsFiltery

                Else
                    dgvVolumes.DataSource = bsFiltery
                End If

            Case "Undo Last Filter"
                Dim LastFilter As Integer
                For LastFilter = 0 To ActiveFilters.GetUpperBound(0)
                    If (ActiveFilters(LastFilter) = "") Then
                        Exit For
                    End If
                Next
                If (LastFilter > 0) Then
                    ActiveFilters(LastFilter - 1) = ""

                    Dim BindFilter As String = ActiveFilters(0)
                    Dim i As Integer = 1
                    Do While ActiveFilters(i) <> Nothing And i < ActiveFilters.GetUpperBound(0)
                        BindFilter += " AND " & ActiveFilters(i)
                        i += 1
                    Loop
                    Dim bsFiltery As New BindingSource
                    bsFiltery.DataSource = dtVolumes
                    bsFiltery.Filter = BindFilter
                    If (dgvVolumes.RowCount = 0) Then
                        dgvVolumes.DataSource = bsFiltery

                    Else
                        dgvVolumes.DataSource = bsFiltery
                    End If
                End If
            Case "Undo All Filters"
                ClearFilter(ActiveFilters, dtVolumes, dgvVolumes)

        End Select
        update_dgvVolumesQty(dgvVolumes.CurrentCell.RowIndex)
    End Sub

    Private Sub get_dtVolumesQty()
        Try
            Me.Cursor = Cursors.WaitCursor
            Dim DateImported = CDate(cbVolumesScenarios.SelectedItem)
            Using con As New MySqlConnection(conString)
                Using cmd As New MySqlCommand("SELECT VolumesSource.VehicleId, VolumesSource.DateRequested, IHS, Renault, Stellantis " _
                                                    & " FROM VolumesSource  " _
                                                    & " LEFT JOIN ( " _
                                                            & " SELECT VehicleId, DateRequested, SUM(QtyRequested) AS IHS " _
                                                            & " FROM VolumesSource " _
                                                            & " WHERE Source = 'IHS' AND DateImported = " & ComillaSimple & DateImported.ToString("yyyy-MM-dd") & ComillaSimple _
                                                            & " GROUP BY VehicleId, DateRequested " _
                                                            & " ) IHS " _
                                                            & "ON IHS.VehicleId = VolumesSource.VehicleId And IHS.DateRequested = VolumesSource.DateRequested " _
                                                   & " LEFT JOIN ( " _
                                                            & " SELECT VehicleId, DateRequested, SUM(QtyRequested) AS Renault " _
                                                            & " FROM VolumesSource " _
                                                            & " WHERE Source = 'Renault' AND DateImported = " & ComillaSimple & DateImported.ToString("yyyy-MM-dd") & ComillaSimple _
                                                            & " GROUP BY VehicleId, DateRequested " _
                                                            & " ) Renault " _
                                                            & "ON Renault.VehicleId = VolumesSource.VehicleId And Renault.DateRequested = VolumesSource.DateRequested " _
                                                  & " LEFT JOIN ( " _
                                                            & " SELECT VehicleId, DateRequested, SUM(QtyRequested) AS Stellantis " _
                                                            & " FROM VolumesSource " _
                                                            & " WHERE Source = 'Stellantis' AND DateImported = " & ComillaSimple & DateImported.ToString("yyyy-MM-dd") & ComillaSimple _
                                                            & " GROUP BY VehicleId, DateRequested " _
                                                            & " ) Stellantis " _
                                                            & "ON Stellantis.VehicleId = VolumesSource.VehicleId And Stellantis.DateRequested = VolumesSource.DateRequested " _
                                                    & " WHERE DateImported = " & ComillaSimple & DateImported.ToString("yyyy-MM-dd") & ComillaSimple _
                                                    & " GROUP BY VehicleId, DateRequested", con)
                    cmd.CommandType = CommandType.Text
                    Using sda As New MySqlDataAdapter(cmd)
                        dtVolumesQty.Clear()
                        sda.Fill(dtVolumesQty)
                    End Using
                End Using
                Me.Cursor = Cursors.Default
            End Using
            If (dtVolumesQty.Rows.Count > 0) Then
                dgvVolumesQty.DataSource = dtVolumesQty
                FormatCells_dgvVolumesQty()
            End If
        Catch ex As Exception
            MsgBox(ex.Message, MessageBoxIcon.Error)
        End Try

    End Sub

    Private Sub cbVolumesScenarios_SelectedIndexChanged(sender As Object, e As EventArgs) Handles cbVolumesScenarios.SelectedIndexChanged
        get_dtVolumes()
        get_dtVolumesQty()
        update_dgvVolumesQty(dgvVolumes.CurrentCell.RowIndex)
    End Sub


    Private Sub dgvVolumes_CellClick(sender As Object, e As DataGridViewCellEventArgs) Handles dgvVolumes.CellClick
        update_dgvVolumesQty(e.RowIndex)
    End Sub

    Private Sub bttRefresh_Click(sender As Object, e As EventArgs) Handles bttRefresh.Click
        ClearFilter(ActiveFilters, dtVolumes, dgvVolumes)
        If (cbVolumesScenarios.SelectedIndex <> -1) Then
            cbVolumesScenarios_SelectedIndexChanged(sender, e)
        End If


    End Sub
    Private Sub ClearFilter(filters() As String, datatable As DataTable, datagridView As DataGridView)
        For i = 0 To filters.GetUpperBound(0)
            filters(i) = ""
        Next
        Dim bsFiltery As New BindingSource
        bsFiltery.DataSource = datatable
        bsFiltery.Filter = ""
        If (datagridView.RowCount = 0) Then
            datagridView.DataSource = bsFiltery
        Else
            datagridView.DataSource = bsFiltery
        End If

    End Sub
    Private Sub update_dgvVolumesQty(currentrow As Integer)
        If (currentrow > -1) Then
            Dim BindFilter As String = "VehicleId = " & dgvVolumes("VehicleId", currentrow).Value.ToString()
            Dim bsFiltery As New BindingSource
            bsFiltery.DataSource = dtVolumesQty
            bsFiltery.Filter = BindFilter
            dgvVolumesQty.DataSource = bsFiltery
        End If
    End Sub

    Private Sub bttAddVehicle_Click(sender As Object, e As EventArgs) Handles bttAddVehicle.Click
        frmCreateVehicle.ShowDialog()
        bttRefresh_Click(sender, e)
    End Sub

    Private Sub bttAddVolumes_Click(sender As Object, e As EventArgs) Handles bttAddVolumes.Click
        If cbVolumesScenarios.SelectedIndex <> -1 AndAlso dgvVolumes.Rows(dgvVolumes.CurrentCell.RowIndex).Cells("VehicleId").Value < 5000 Then
            Dim FromDate As Date
            Dim OverWrite As Boolean = False
            Dim CancelAdd As Boolean = False

            FrmVolumesAdd.txtPosition.Text = "[" & dgvVolumes("VehicleId", dgvVolumes.CurrentRow.Index).Value.ToString() & "]  " _
                                                & "[" & dgvVolumes("Name", dgvVolumes.CurrentRow.Index).Value.ToString() & "] " _
                                                & "[" & cbVolumesScenarios.SelectedItem & "]"

            Dim result As DialogResult = FrmVolumesAdd.ShowDialog()
            If result = DialogResult.OK Then
                ' El formulario se cerró con OK, ahora recoge el dato devuelto
                FromDate = FrmVolumesAdd.FromDate

                Do While FromDate <= FrmVolumesAdd.ToDate
                    For Each row As DataGridViewRow In dgvVolumesQty.Rows
                        If row.Cells("DateRequested").Value = FromDate And OverWrite = False Then
                            If MsgBox("There are coincident dates. Do you want to replace?", MsgBoxStyle.OkCancel) = MsgBoxResult.Ok Then
                                OverWrite = True
                            Else
                                CancelAdd = True
                                Exit Do
                            End If
                        End If

                    Next
                    FromDate = FromDate.AddMonths(1)
                Loop

                FromDate = FrmVolumesAdd.FromDate
                Do While FromDate <= FrmVolumesAdd.ToDate And CancelAdd = False

                    If OverWrite = True Then
                        ReplaceQty(FromDate, FrmVolumesAdd.Qty)
                    Else
                        ReplaceQty(FromDate, FrmVolumesAdd.Qty)
                    End If

                    FromDate = FromDate.AddMonths(1)
                Loop
            End If


        End If
    End Sub
    Private Sub ReplaceQty(FromDate As Date, Qty As Double)

        Dim DateImported = CDate(cbVolumesScenarios.SelectedItem)

        Me.Cursor = Cursors.WaitCursor
        Try
            Dim ReplaceSentence = "REPLACE INTO VolumesSource " _
                                        & " (DateImported, Source, VehicleId, DateRequested, QtyRequested)  " _
                                        & " VALUES ( " _
                                        & ComillaSimple & DateImported.ToString("yyyy-MM-dd") & ComillaSimple & Coma _
                                        & ComillaSimple & "IHS" & ComillaSimple & Coma _
                                        & ComillaSimple & dgvVolumes("VehicleId", dgvVolumes.CurrentRow.Index).Value.ToString() & ComillaSimple & Coma _
                                        & ComillaSimple & FromDate.ToString("yyyy/MM/dd") & ComillaSimple & Coma _
                                        & ComillaSimple & Qty.ToString & ComillaSimple _
                                        & " )" _
                                        & ""

            Dim RecordUpdated = DataBaseUpdate(ReplaceSentence)
            If (Not RecordUpdated) Then
                MsgBox("Error insert Quantities on Volumes", MsgBoxStyle.Critical)
            End If

        Catch ex As Exception
            MsgBox(ex.Message, MessageBoxIcon.Error)
        End Try
        Me.Cursor = Cursors.Default
    End Sub

    Private Function DataBaseUpdate(Sentence As String) As Boolean
        Try
            Using con As New MySqlConnection(conString)
                Using cmd As New MySqlCommand(Sentence, con)
                    con.Open()
                    cmd.ExecuteNonQuery()
                    con.Close()
                End Using
            End Using
            Return True
        Catch ex As Exception
            MsgBox(ex.Message)
            Return False
        End Try


    End Function
End Class