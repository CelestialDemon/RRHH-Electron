Imports System.Data.SqlClient
Imports System.ComponentModel
Imports System.Reflection.Emit
Imports MySql.Data.MySqlClient
Imports System.Net.Http.Headers
Imports Mysqlx.XDevAPI.Relational
Imports System.Runtime.InteropServices
Imports Google.Protobuf.WellKnownTypes
Imports ZstdSharp.Unsafe
Imports System.Globalization
Imports Org.BouncyCastle.Crmf
Imports System.Windows.Forms.VisualStyles.VisualStyleElement
Imports Org.BouncyCastle.Crypto.Macs
Imports System.Text.RegularExpressions
Imports K4os.Compression.LZ4.Encoders
Imports System.Windows.Forms.VisualStyles.VisualStyleElement.Button
Imports Org.BouncyCastle.Crypto.Engines
Imports System.Diagnostics.Tracing
Imports System.Runtime.Serialization
Imports Mysqlx.Crud
Imports System.Diagnostics.Eventing.Reader
'Imports DocumentFormat.OpenXml
'Imports DocumentFormat.OpenXml.Packaging
'Imports DocumentFormat.OpenXml.Spreadsheet
Imports System.IO

'Servidor vl28119.dinaserver.com
'BBDD defta_Budget
'Usuario BudgetRW 
'Clave YJuv2h8#55%%

Public Class FrmBudgetManagement
    Dim dtBudgetScenarios As New DataTable
    Dim dtBudgetParts As New DataTable
    Dim dtBudgetPrice As New DataTable
    Dim dtBudgetQty As New DataTable
    Dim dtBudgetPriceChangesApp As New DataTable
    Dim dtBudgetQtyChangesApp As New DataTable
    Dim IdBudget As String
    Dim OldBudgetScenarioIndex As Integer
    Dim CellOnEditValue As String
    Dim RowId As Integer
    Dim ColumnId As Integer
    Dim ActiveFilters(10) As String
    Const Coma = ","
    Const ComillaSimple = "'"
    Private Sub LoadBudgetScenarios()
        Dim conString As String = ""
        Using con As New MySqlConnection(conString)
            Using cmd As New MySqlCommand("SELECT IdBudget, BudgetScenarios.Name as Version, FromDate AS 'From Date', BudgetScenarios.IdStatusType, CreationDate, StatusType.Name AS Status " _
                                            & " FROM BudgetScenarios " _
                                            & " INNER JOIN StatusType " _
                                                & " ON StatusType.IdStatusType = BudgetScenarios.IdStatusType ", con)
                cmd.CommandType = CommandType.Text
                Using sda As New MySqlDataAdapter(cmd)
                    dtBudgetScenarios.Clear()
                    cbBudgetScenarios.Items.Clear()
                    sda.Fill(dtBudgetScenarios)
                    For i = 0 To dtBudgetScenarios.Rows.Count - 1
                        Dim row As DataRow = dtBudgetScenarios.Rows(i)
                        cbBudgetScenarios.Items.Add(row("IdBudget") & " " & row("Version"))
                    Next
                End Using
            End Using
        End Using
    End Sub
    Private Sub ActivateControls(IdBudget As Integer)
        Dim row() As DataRow = dtBudgetScenarios.Select("IdBudget = " & IdBudget)
        If (row.Length > 0) Then
            lblStatus.Text = row(0)("Status")
            Select Case row(0)("Status")
                Case "OPEN"
                    dgvBudgetPrice.ReadOnly = False
                    dgvBudgetQty.ReadOnly = False
                    bttAddQty.Enabled = True
                    bttDelete.Enabled = True
                    bttAddQty.Enabled = True
                    bttSaveQty.Enabled = True
                    lblStatus.ForeColor = Color.Blue
                Case "CLOSE"
                    dgvBudgetPrice.ReadOnly = True
                    dgvBudgetQty.ReadOnly = True
                    bttAddQty.Enabled = False
                    bttDelete.Enabled = False
                    bttAddQty.Enabled = False
                    bttSaveQty.Enabled = False
                    lblStatus.ForeColor = Color.Red
                Case Else

            End Select
        End If
    End Sub
    Private Sub bttRefresh_Click(sender As Object, e As EventArgs) Handles bttRefresh.Click
        If (cbBudgetScenarios.SelectedIndex <> -1) Then
            Dim ActiveCell = dgvBudget.CurrentCell.RowIndex
            cbBudgetScenarios_SelectedIndexChanged(sender, e)
            dgvBudget.CurrentCell = dgvBudget.Rows(ActiveCell).Cells("ProductCode")
        End If

        'Dim IdBudget As String = cbBudgetScenarios.SelectedItem
        'IdBudget = IdBudget.Substring(0, InStr(IdBudget, " ") - 1)

        'get_dtBudgetParts(IdBudget)
        'get_dtBudgetPrice(IdBudget)
        'get_dtBudgetQty(IdBudget)
        'get_dtBudgetPriceChangesApp(IdBudget)
        'get_dtBudgetQtyChangesApp(IdBudget)

        'If (dtBudgetParts.Rows.Count > 0) Then
        'udpdate_dtbudgetParts()
        'End If
    End Sub

    Private Sub cbBudgetScenarios_SelectedIndexChanged(sender As Object, e As EventArgs) Handles cbBudgetScenarios.SelectedIndexChanged
        Dim Answer As Int16
        If dtBudgetQty.Rows.Count > 0 Or dtBudgetPrice.Rows.Count > 0 Then
            Answer = CheckChangesToSave()
        End If
        Select Case Answer
            Case 2 'Se ha cancelado el proceso de cambio por el usuario al haber cambios pendientes
                RemoveHandler cbBudgetScenarios.SelectedIndexChanged, AddressOf cbBudgetScenarios_SelectedIndexChanged
                cbBudgetScenarios.SelectedIndex = OldBudgetScenarioIndex
                AddHandler cbBudgetScenarios.SelectedIndexChanged, AddressOf cbBudgetScenarios_SelectedIndexChanged
                Return
            Case 6 'El usuario quiere grabar los cambios
                'Intentamos grabar los cambios
                Dim RecordsSaved As Boolean = SaveChangesOnBudgetQty()
                If (RecordsSaved) Then
                    RecordsSaved = SaveChangesOnBudgetPrice()
                End If
                'Si no lo conseguimos cancelamos el proceso
                If (RecordsSaved = False) Then
                    MsgBox("The changes could Not be saved. Process canceled.", MessageBoxIcon.Error)
                    RemoveHandler cbBudgetScenarios.SelectedIndexChanged, AddressOf cbBudgetScenarios_SelectedIndexChanged
                    cbBudgetScenarios.SelectedIndex = OldBudgetScenarioIndex
                    AddHandler cbBudgetScenarios.SelectedIndexChanged, AddressOf cbBudgetScenarios_SelectedIndexChanged
                End If



        End Select
        OldBudgetScenarioIndex = cbBudgetScenarios.SelectedIndex
        IdBudget = cbBudgetScenarios.SelectedItem
        IdBudget = IdBudget.Substring(0, InStr(IdBudget, " ") - 1)
        ActivateControls(IdBudget)
        get_dtBudgetParts(IdBudget)
        get_dtBudgetPrice(IdBudget)
        get_dtBudgetQty(IdBudget)
        get_dtBudgetPriceChangesApp(IdBudget)
        get_dtBudgetQtyChangesApp(IdBudget)

        If (dtBudgetParts.Rows.Count > 0) Then
            dgvBudget.DataSource = dtBudgetParts
            udpdate_dtbudgetParts()
            update_dgvbyParts(dgvBudget.CurrentRow.Index)
        End If

    End Sub
    Private Sub get_dtBudgetParts(IdBudget As Integer)
        Dim conString As String = ""
        Me.Cursor = Cursors.WaitCursor
        Try
            Using con As New MySqlConnection(conString)
                Using cmd As New MySqlCommand("SELECT IdDeftaParts, CompanyCode, CustomerPlantCode, CustomerPlantName, ProductCode, ProductName FROM  DeftaParts " _
                                            & " WHERE IdDeftaParts IN ( " _
                                                 & " SELECT IdDeftaParts FROM `BudgetPrice` WHERE IdBudget = " & IdBudget & "" _
                                                 & " UNION  " _
                                                 & " SELECT IdDeftaParts FROM `BudgetQty` where IdBudget = " & IdBudget & ")", con)
                    cmd.CommandType = CommandType.Text
                    Using sda As New MySqlDataAdapter(cmd)
                        dtBudgetParts.Clear()
                        sda.Fill(dtBudgetParts)
                    End Using
                End Using
            End Using
        Catch ex As Exception
            MsgBox(ex.Message, MessageBoxIcon.Error)
        End Try
        Me.Cursor = Cursors.Default
    End Sub
    Private Sub get_dtBudgetPrice(IdBudget As Integer)
        Dim conString As String = ""
        Me.Cursor = Cursors.WaitCursor
        Using con As New MySqlConnection(conString)
            Using cmd As New MySqlCommand(" SELECT IdDeftaParts, Date, Price, 0 As ToBeUpdate  FROM `BudgetPrice` WHERE IdBudget = " & IdBudget & "", con)
                cmd.CommandType = CommandType.Text
                Using sda As New MySqlDataAdapter(cmd)
                    dtBudgetPrice.Clear()
                    sda.Fill(dtBudgetPrice)
                End Using
            End Using
        End Using
        Me.Cursor = Cursors.Default
    End Sub
    Private Sub get_dtBudgetPriceChangesApp(IdBudget As Integer)
        Dim conString As String = ""
        Me.Cursor = Cursors.WaitCursor
        Using con As New MySqlConnection(conString)
            Using cmd As New MySqlCommand("Select IdDeftaParts, Date, Amount, BudgetPriceChanges.IdPriceChangesType As IdPriceChangesType, Type FROM BudgetPriceChanges " _
                                              & " INNER JOIN BudgetPriceChangesApp On BudgetPriceChangesApp.IdBudgetPriceChanges = BudgetPriceChanges.IdBudgetPriceChanges " _
                                              & " INNER JOIN PriceChangesType On PriceChangesType.IdPriceChangesType = BudgetPriceChanges.IdPriceChangesType " _
                                              & " WHERE BudgetPriceChanges.IdBudget = " & IdBudget & "", con)
                cmd.CommandType = CommandType.Text
                Using sda As New MySqlDataAdapter(cmd)
                    dtBudgetPriceChangesApp.Clear()
                    sda.Fill(dtBudgetPriceChangesApp)
                End Using
            End Using
        End Using
        Me.Cursor = Cursors.Default
    End Sub
    Private Sub get_dtBudgetQtyChangesApp(IdBudget As Integer)
        Dim conString As String = ""
        Me.Cursor = Cursors.WaitCursor
        Using con As New MySqlConnection(conString)
            Using cmd As New MySqlCommand("Select IdDeftaParts, Date, Value, BudgetQtyChanges.IdQtyChangesType As IdQtyChangesType, Type FROM BudgetQtyChanges " _
                                              & " INNER JOIN BudgetQtyChangesApp On BudgetQtyChangesApp.IdBudgetQtyChanges = BudgetQtyChanges.IdBudgetQtyChanges " _
                                              & " INNER JOIN QtyChangesType On QtyChangesType.IdQtyChangesType = BudgetQtyChanges.IdQtyChangesType " _
                                              & " WHERE BudgetQtyChanges.IdBudget = " & IdBudget & "", con)
                cmd.CommandType = CommandType.Text
                Using sda As New MySqlDataAdapter(cmd)
                    dtBudgetQtyChangesApp.Clear()
                    sda.Fill(dtBudgetQtyChangesApp)
                End Using
            End Using
        End Using
        Me.Cursor = Cursors.Default
    End Sub
    Private Sub get_dtBudgetQty(IdBudget As Integer)        '
        Dim conString As String = ""
        Me.Cursor = Cursors.WaitCursor
        Using con As New MySqlConnection(conString)
            Using cmd As New MySqlCommand("Select IdDeftaParts, Date, Qty, 0 AS ToBeUpdate, IdQtySourceType FROM `BudgetQty` where IdBudget = " & IdBudget & "", con)
                cmd.CommandType = CommandType.Text
                Using sda As New MySqlDataAdapter(cmd)
                    dtBudgetQty.Clear()
                    sda.Fill(dtBudgetQty)
                End Using
            End Using
        End Using
        Me.Cursor = Cursors.Default
    End Sub

    Private Sub udpdate_dtbudgetParts(Optional Filter As String = "")
        Me.Cursor = Cursors.WaitCursor
        Dim Encontrado As Boolean
        Dim BudgetPartsrow As DataRow
        Dim InitialRow As Int16
        Dim FinalRow As Int16
        If Filter = "" Then
            InitialRow = 0
            FinalRow = dtBudgetParts.Rows.Count - 1
        Else
            InitialRow = CInt(Filter)
            FinalRow = CInt(Filter)
        End If
        'Recorremos todas los articulos de budget
        For i = InitialRow To FinalRow
            BudgetPartsrow = dtBudgetParts.Rows(i)
            'Seleccionamos las cantidades de dichos articulos
            Dim BudgetQtyrows As DataRow() = dtBudgetQty.Select("IdDeftaParts = " & BudgetPartsrow("IdDeftaParts") & "")
            For j = 0 To BudgetQtyrows.Length - 1
                Dim Yearint = Year(BudgetQtyrows(j)("Date"))
                Encontrado = False
                'Debemos incluir en la tabla nuevas columnas con los resumenes de datos anuales (Cantidades, Importes, LTAs)
                For Each col As DataColumn In dtBudgetParts.Columns ' Bucle sobre las columnas
                    If col.ColumnName = "Qty" & " " & CStr(Yearint) Then
                        Encontrado = True
                    End If
                Next
                If (Encontrado = False) Then
                    AddNewColumns_dtBudgetParts(Yearint)
                End If

                Dim qty As Double = BudgetQtyrows(j)("Qty")
                'Acumulamos Cantidad
                BudgetPartsrow("Qty" & " " & CStr(Yearint)) = BudgetPartsrow("Qty" & " " & CStr(Yearint)) + BudgetQtyrows(j)("Qty")
                'Buscamos el precio
                Dim BudgetDate As Date = BudgetQtyrows(j)("Date")
                Dim SentenceSelect As String = "IdDeftaParts = " & BudgetPartsrow("IdDeftaParts").ToString & " And Date = '" & BudgetDate.ToString("yyyy-MM-dd") & "'"
                Dim BudgetPricerows As DataRow() = dtBudgetPrice.Select(SentenceSelect)
                If (BudgetPricerows.Length > 0) Then
                    'Acumulamos importe
                    BudgetPartsrow("Amount" & " " & CStr(Yearint)) = BudgetPartsrow("Amount" & " " & CStr(Yearint)) + (BudgetQtyrows(j)("Qty") * BudgetPricerows(0)("Price"))
                End If

                SentenceSelect = "IdDeftaParts = " & BudgetPartsrow("IdDeftaParts").ToString & " AND Date = '" & BudgetDate.ToString("yyyy-MM-dd") & "'" & " AND IdPriceChangesType = 1"
                AccumulatePriceChanges(SentenceSelect, Yearint, BudgetQtyrows(j)("Qty"), i)
                SentenceSelect = "IdDeftaParts = " & BudgetPartsrow("IdDeftaParts").ToString & " AND Date = '" & BudgetDate.ToString("yyyy-MM-dd") & "'" & " AND IdPriceChangesType = 5"
                AccumulatePriceChanges(SentenceSelect, Yearint, BudgetQtyrows(j)("Qty"), i)
                SentenceSelect = "IdDeftaParts = " & BudgetPartsrow("IdDeftaParts").ToString & " AND Date = '" & BudgetDate.ToString("yyyy-MM-dd") & "'" & " AND IdPriceChangesType = 6"
                AccumulatePriceChanges(SentenceSelect, Yearint, BudgetQtyrows(j)("Qty"), i)
                SentenceSelect = "IdDeftaParts = " & BudgetPartsrow("IdDeftaParts").ToString & " AND Date = '" & BudgetDate.ToString("yyyy-MM-dd") & "'" & " AND IdPriceChangesType = 3"
                AccumulatePriceChanges(SentenceSelect, Yearint, BudgetQtyrows(j)("Qty"), i)
                SentenceSelect = "IdDeftaParts = " & BudgetPartsrow("IdDeftaParts").ToString & " AND Date = '" & BudgetDate.ToString("yyyy-MM-dd") & "'" & " AND IdPriceChangesType = 2"
                AccumulatePriceChanges(SentenceSelect, Yearint, BudgetQtyrows(j)("Qty"), i)
                SentenceSelect = "IdDeftaParts = " & BudgetPartsrow("IdDeftaParts").ToString & " AND Date = '" & BudgetDate.ToString("yyyy-MM-dd") & "'" & " AND IdPriceChangesType = 4"
                AccumulatePriceChanges(SentenceSelect, Yearint, BudgetQtyrows(j)("Qty"), i)
            Next
        Next


        FormatCells_dgvBudget()
        Me.Cursor = Cursors.Default


    End Sub
    Private Sub FormatCells_dgvBudget()
        For Each col As DataGridViewColumn In dgvBudget.Columns
            If col.Name Like "*Qty*" Then
                col.DefaultCellStyle.Format = "N0"
                col.DefaultCellStyle.Alignment = DataGridViewContentAlignment.MiddleRight
            End If
            If col.Name Like "*Amount*" Or col.Name Like "*LTA*" Or col.Name Like "*RM*" Or col.Name Like "*TOKEN*" Or col.Name Like "*PRICE*" Or col.Name Like "*TECHNICAL*" Then
                col.DefaultCellStyle.Format = "C2"
                col.DefaultCellStyle.Alignment = DataGridViewContentAlignment.MiddleRight
            End If

        Next
    End Sub
    Private Sub AccumulatePriceChanges(SentenceSelect As String, Yearint As Int16, Qty As Double, element As Int16)
        Dim BudgetPartsrow As DataRow
        BudgetPartsrow = dtBudgetParts.Rows(element)
        Dim BudgetPriceChangesrows As DataRow() = dtBudgetPriceChangesApp.Select(SentenceSelect)
        If (BudgetPriceChangesrows.Length > 0) Then
            'Acumulamos importe Cambios
            BudgetPartsrow(BudgetPriceChangesrows(0)("Type") & " " & CStr(Yearint)) = BudgetPartsrow(BudgetPriceChangesrows(0)("Type") & " " & CStr(Yearint)) + (Qty * BudgetPriceChangesrows(0)("Amount"))
        End If
    End Sub
    Private Sub AddNewColumns_dtBudgetParts(Yearint As Int16)
        Dim ColumnQty = New DataColumn
        With ColumnQty
            .ColumnName = "Qty" & " " & CStr(Yearint)
            .DataType = System.Type.GetType("System.Double")
            .DefaultValue = 0.0
        End With
        dtBudgetParts.Columns.Add(ColumnQty)


        Dim ColumnAmount = New DataColumn
        With ColumnAmount
            .ColumnName = "Amount" & " " & CStr(Yearint)
            .DataType = System.Type.GetType("System.Double")
            .DefaultValue = 0.0
        End With
        dtBudgetParts.Columns.Add(ColumnAmount)

        Dim ColumnLTA = New DataColumn
        With ColumnLTA
            .ColumnName = "LTA" & " " & CStr(Yearint)
            .DataType = System.Type.GetType("System.Double")
            .DefaultValue = 0.0
        End With
        dtBudgetParts.Columns.Add(ColumnLTA)

        Dim ColumnTOKEN = New DataColumn
        With ColumnTOKEN
            .ColumnName = "TOKEN" & " " & CStr(Yearint)
            .DataType = System.Type.GetType("System.Double")
            .DefaultValue = 0.0
        End With
        dtBudgetParts.Columns.Add(ColumnTOKEN)

        Dim ColumnTOKEN1 = New DataColumn
        With ColumnTOKEN1
            .ColumnName = "TOKEN1" & " " & CStr(Yearint)
            .DataType = System.Type.GetType("System.Double")
            .DefaultValue = 0.0
        End With
        dtBudgetParts.Columns.Add(ColumnTOKEN1)

        Dim ColumnRM = New DataColumn
        With ColumnRM
            .ColumnName = "RM" & " " & CStr(Yearint)
            .DataType = System.Type.GetType("System.Double")
            .DefaultValue = 0.0
        End With
        dtBudgetParts.Columns.Add(ColumnRM)

        Dim ColumnPE = New DataColumn
        With ColumnPE
            .ColumnName = "PRICE ERROR" & " " & CStr(Yearint)
            .DataType = System.Type.GetType("System.Double")
            .DefaultValue = 0.0
        End With
        dtBudgetParts.Columns.Add(ColumnPE)

        Dim ColumnTM = New DataColumn
        With ColumnTM
            .ColumnName = "TECHNICAL MODIF" & " " & CStr(Yearint)
            .DataType = System.Type.GetType("System.Double")
            .DefaultValue = 0.0
        End With
        dtBudgetParts.Columns.Add(ColumnTM)
    End Sub
    Private Sub InitializeColumns_dtBudgetParts(element As Int16)
        Dim BudgetPartsrow As DataRow
        BudgetPartsrow = dtBudgetParts.Rows(element)
        For Each col As DataColumn In dtBudgetParts.Columns ' Bucle sobre las columnas
            If (col.ColumnName Like "Qty*" Or col.ColumnName Like "Amount*" Or col.ColumnName Like "LTA*" Or col.ColumnName Like "TOKEN*" Or col.ColumnName Like "PRICE*" Or col.ColumnName Like "TECHNICAL*") Then
                BudgetPartsrow(col.ColumnName) = 0.0
            End If
        Next

    End Sub
    Private Sub dgvBudget_CellMouseDown(sender As Object, e As DataGridViewCellMouseEventArgs) Handles dgvBudget.CellMouseDown
        If e.Button = MouseButtons.Right Then ' Si es clic derecho
            If e.RowIndex >= 0 And e.ColumnIndex >= 0 Then ' Asegura que es sobre una celda
                ' Selecciona la fila para tener el contexto del registro
                dgvBudget.ClearSelection()
                dgvBudget.Rows(e.RowIndex).Selected = True
                ' Muestra el menú contextual en la posición del clic
                ' mnuContextgrid.Show(dgvBudget, e.X, e.Y)
            End If
        End If
    End Sub

    Private Sub bttSearch_Click(sender As Object, e As EventArgs) Handles bttSearch.Click
        Dim FindCell As Boolean = False

        'Mirar si el valor esta en la fila seleccionada, si esta buscar despues
        If (txtSearch.Text <> "" And dgvBudget.CurrentRow IsNot Nothing) Then
            Dim InitialRow As Int16 = dgvBudget.CurrentRow.Index
            'Buscamos por debajo de la fila seleccionada
            For i = InitialRow + 1 To dgvBudget.RowCount - 1
                Dim Row As DataGridViewRow = dgvBudget.Rows(i)
                For Each Cell As DataGridViewCell In Row.Cells
                    If Cell.Value.ToString.ToUpper Like txtSearch.Text.ToUpper Then
                        FindCell = True
                        dgvBudget.CurrentCell = Cell
                        Exit For
                    End If
                Next
                If (FindCell) Then
                    Exit For
                End If
            Next
            'Si no hemo encontrado nada buscamos por encima de la fila seleccionanda
            If (FindCell = False) Then
                For i = 0 To InitialRow
                    Dim Row As DataGridViewRow = dgvBudget.Rows(i)
                    For Each Cell As DataGridViewCell In Row.Cells
                        If Cell.Value.ToString.ToUpper Like txtSearch.Text.ToUpper Then
                            FindCell = True
                            dgvBudget.CurrentCell = Cell
                            Exit For
                        End If
                    Next
                    If (FindCell) Then
                        Exit For
                    End If
                Next
            End If
            If (FindCell) Then
                update_dgvbyParts(dgvBudget.CurrentRow.Index)
            End If

        End If

    End Sub
    Private Sub update_dgvbyParts(Currentrow As Int16)

        Dim bsFilterQty As New BindingSource
        bsFilterQty.DataSource = dtBudgetQty
        bsFilterQty.Filter = "IdDeftaParts = " & dgvBudget("IdDeftaParts", dgvBudget.CurrentRow.Index).Value.ToString()
        If (dgvBudgetQty.RowCount = 0) Then
            dgvBudgetQty.DataSource = bsFilterQty
            FormatCells_dgvBudgetQty()
        Else
            dgvBudgetQty.DataSource = bsFilterQty
        End If



        Dim bsFilterPrice As New BindingSource
        bsFilterPrice.DataSource = dtBudgetPrice
        bsFilterPrice.Filter = "IdDeftaParts = " & dgvBudget("IdDeftaParts", dgvBudget.CurrentRow.Index).Value.ToString()
        If (dgvBudgetPrice.RowCount = 0) Then
            dgvBudgetPrice.DataSource = bsFilterPrice
            FormatCells_dgvBudgetPrice()
        Else
            dgvBudgetPrice.DataSource = bsFilterPrice
        End If

        Dim bsFilterPriceChanges As New BindingSource
        bsFilterPriceChanges.DataSource = dtBudgetPriceChangesApp
        bsFilterPriceChanges.Filter = "IdDeftaParts = " & dgvBudget("IdDeftaParts", dgvBudget.CurrentRow.Index).Value.ToString()
        If (dgvBudgetPriceChanges.RowCount = 0) Then
            dgvBudgetPriceChanges.DataSource = bsFilterPriceChanges
            FormatCells_dgvBudgetPriceChanges()
        Else
            dgvBudgetPriceChanges.DataSource = bsFilterPriceChanges
        End If

        Dim bsFilterQtyChanges As New BindingSource
        bsFilterQtyChanges.DataSource = dtBudgetQtyChangesApp
        bsFilterQtyChanges.Filter = "IdDeftaParts = " & dgvBudget("IdDeftaParts", dgvBudget.CurrentRow.Index).Value.ToString()
        If (dgvBudgetQtyChanges.RowCount = 0) Then
            dgvBudgetQtyChanges.DataSource = bsFilterQtyChanges
            FormatCells_dgvBudgetQtyChanges()
        Else
            dgvBudgetQtyChanges.DataSource = bsFilterQtyChanges
        End If



    End Sub
    Private Sub FormatCells_dgvBudgetQty()
        dgvBudgetQty.ClipboardCopyMode = DataGridViewClipboardCopyMode.EnableWithAutoHeaderText
        For Each col As DataGridViewColumn In dgvBudgetQty.Columns
            If col.Name Like "*Qty*" Then
                col.DefaultCellStyle.Format = "N0"
                col.DefaultCellStyle.Alignment = DataGridViewContentAlignment.MiddleRight
            Else
                col.ReadOnly = True
            End If
            If col.Name Like "Id*" Then
                col.Visible = False
            End If
            If col.Name Like "ToBeUpdate" Then
                col.Visible = False
            End If
            If col.Name Like "IdQtySourceType" Then
                col.Visible = False
            End If

        Next
    End Sub
    Private Sub FormatCells_dgvBudgetPrice()
        For Each col As DataGridViewColumn In dgvBudgetPrice.Columns
            If col.Name Like "*Price*" Then
                col.DefaultCellStyle.Format = "C6"
                col.DefaultCellStyle.Alignment = DataGridViewContentAlignment.MiddleRight
            End If
            If col.Name Like "Id*" Then
                col.Visible = False
            End If
            If col.Name Like "ToBeUpdate" Then
                col.Visible = False
            End If
        Next
    End Sub
    Private Sub FormatCells_dgvBudgetQtyChanges()
        For Each col As DataGridViewColumn In dgvBudgetQtyChanges.Columns
            If col.Name Like "*Value*" Then
                col.DefaultCellStyle.Format = "N4"
                col.DefaultCellStyle.Alignment = DataGridViewContentAlignment.MiddleRight
            End If
            If col.Name Like "Id*" Then
                col.Visible = False
            End If
        Next
    End Sub
    Private Sub FormatCells_dgvBudgetPriceChanges()
        For Each col As DataGridViewColumn In dgvBudgetPriceChanges.Columns
            If col.Name Like "*Amount*" Then
                col.DefaultCellStyle.Format = "C6"
                col.DefaultCellStyle.Alignment = DataGridViewContentAlignment.MiddleRight
            End If
            If col.Name Like "Id*" Then
                col.Visible = False
            End If
        Next
    End Sub

    Private Sub dgvBudget_CellClick(sender As Object, e As DataGridViewCellEventArgs) Handles dgvBudget.CellClick
        update_dgvbyParts(dgvBudget.CurrentRow.Index)
    End Sub

    Private Sub BudgetManagement_Load(sender As Object, e As EventArgs) Handles Me.Load
        LoadBudgetScenarios()
    End Sub

    Private Sub dgvBudgetQty_CellFormatting(sender As Object, e As DataGridViewCellFormattingEventArgs) Handles dgvBudgetQty.CellFormatting
        If e.RowIndex >= 0 AndAlso e.Value IsNot Nothing Then
            ' Formato para una columna específica por nombre
            If dgvBudgetQty.Columns(e.ColumnIndex).Name = "Qty" And e.Value IsNot DBNull.Value And dgvBudgetQty.Rows(e.RowIndex).Cells("IdQtySourceType").Value IsNot DBNull.Value Then
                Select Case dgvBudgetQty.Rows(e.RowIndex).Cells("IdQtySourceType").Value
                    Case 1 'Real
                        dgvBudgetQty.Rows(e.RowIndex).DefaultCellStyle.BackColor = Color.LightGray
                        dgvBudgetQty.Rows(e.RowIndex).DefaultCellStyle.ForeColor = Color.Black
                    Case 2 ' Manual
                        dgvBudgetQty.Rows(e.RowIndex).DefaultCellStyle.BackColor = Color.White
                        dgvBudgetQty.Rows(e.RowIndex).DefaultCellStyle.ForeColor = Color.Black
                    Case 3 ' ihs
                        dgvBudgetQty.Rows(e.RowIndex).DefaultCellStyle.BackColor = Color.LightGreen
                        dgvBudgetQty.Rows(e.RowIndex).DefaultCellStyle.ForeColor = Color.Black
                    Case 4 'rsa
                        dgvBudgetQty.Rows(e.RowIndex).DefaultCellStyle.BackColor = Color.LightYellow
                        dgvBudgetQty.Rows(e.RowIndex).DefaultCellStyle.ForeColor = Color.Black
                    Case 5 ' Stellantis
                        dgvBudgetQty.Rows(e.RowIndex).DefaultCellStyle.BackColor = Color.LightBlue
                        dgvBudgetQty.Rows(e.RowIndex).DefaultCellStyle.ForeColor = Color.Black
                    Case 6 'EDI
                        dgvBudgetQty.Rows(e.RowIndex).DefaultCellStyle.BackColor = Color.LightSalmon
                        dgvBudgetQty.Rows(e.RowIndex).DefaultCellStyle.ForeColor = Color.Black
                End Select
            End If
        End If
    End Sub

    Private Sub dgvBudgetQty_CellEndEdit(sender As Object, e As DataGridViewCellEventArgs) Handles dgvBudgetQty.CellEndEdit


        InitializeColumns_dtBudgetParts(dgvBudget.CurrentCell.RowIndex)
        udpdate_dtbudgetParts(dgvBudget.CurrentCell.RowIndex.ToString)
    End Sub

    Private Sub ButAddQty_Click(sender As Object, e As EventArgs) Handles bttAddQty.Click
        Dim FromDate As Date
        Dim OverWrite As Boolean = False
        Dim CancelAdd As Boolean = False
        If (cbBudgetScenarios.SelectedIndex <> -1) Then
            FrmBudgetQtyAdd.txtPosition.Text = "[" & dgvBudget("CompanyCode", dgvBudget.CurrentRow.Index).Value.ToString() & "]  " _
                                            & "[" & dgvBudget("CustomerPlantCode", dgvBudget.CurrentRow.Index).Value.ToString() & " " _
                                            & dgvBudget("CustomerPlantName", dgvBudget.CurrentRow.Index).Value.ToString() & "] " _
                                            & "[" & dgvBudget("ProductCode", dgvBudget.CurrentRow.Index).Value.ToString() & " " _
                                            & dgvBudget("ProductName", dgvBudget.CurrentRow.Index).Value.ToString() & "]"

            Dim result As DialogResult = FrmBudgetQtyAdd.ShowDialog()
            If result = DialogResult.OK Then
                ' El formulario se cerró con OK, ahora recoge el dato devuelto
                FromDate = FrmBudgetQtyAdd.FromDate

                Do While FromDate <= FrmBudgetQtyAdd.ToDate
                    For Each row As DataGridViewRow In dgvBudgetQty.Rows
                        If row.Cells("Date").Value = FromDate And OverWrite = False Then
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

                FromDate = FrmBudgetQtyAdd.FromDate
                Do While FromDate <= FrmBudgetQtyAdd.ToDate And CancelAdd = False

                    If OverWrite = True Then
                        ReplaceQty(FromDate, FrmBudgetQtyAdd.Qty)
                        ReplacePrice(FromDate, FrmBudgetQtyAdd.Price)
                    Else
                        InsertQty(FromDate, FrmBudgetQtyAdd.Qty)
                        InsertPrice(FromDate, FrmBudgetQtyAdd.Price)
                    End If

                    FromDate = FromDate.AddMonths(1)
                Loop
                If CancelAdd = False Then
                    InitializeColumns_dtBudgetParts(dgvBudget.CurrentCell.RowIndex)
                    udpdate_dtbudgetParts(dgvBudget.CurrentCell.RowIndex.ToString)
                End If
            End If
        End If
    End Sub
    Private Sub InsertQty(FromDate As Date, Qty As Double)
        'Insertamos un cambio manual
        Dim newrow As DataRow = dtBudgetQty.NewRow()
        newrow("IdDeftaParts") = dgvBudget("IdDeftaParts", dgvBudget.CurrentRow.Index).Value
        newrow("Date") = FromDate
        newrow("Qty") = Qty
        newrow("ToBeUpdate") = True
        dtBudgetQty.Rows.Add(newrow)
    End Sub
    Private Sub InsertPrice(FromDate As Date, Price As Double)
        'Insertamos un cambio manual
        Dim newrow As DataRow = dtBudgetPrice.NewRow()
        newrow("IdDeftaParts") = dgvBudget("IdDeftaParts", dgvBudget.CurrentRow.Index).Value
        newrow("Date") = FromDate
        newrow("Price") = Price
        newrow("ToBeUpdate") = True
        dtBudgetPrice.Rows.Add(newrow)
    End Sub
    Private Sub ReplaceQty(FromDate As Date, Qty As Double)
        Dim row() As DataRow
        Dim SelectSentence = "IdDeftaParts = " & dgvBudget("IdDeftaParts", dgvBudget.CurrentRow.Index).Value & " AND " & "Date = #" & FromDate.ToString("yyyy/MM/dd") & "#"
        row = dtBudgetQty.Select(SelectSentence)
        If row.Length = 1 Then
            row(0)("Qty") = Qty
            row(0)("ToBeUpdate") = True
        Else
            InsertQty(FromDate, Qty)
        End If
    End Sub
    Private Sub ReplacePrice(FromDate As Date, Price As Double)
        Dim row() As DataRow
        Dim SelectSentence = "IdDeftaParts = " & dgvBudget("IdDeftaParts", dgvBudget.CurrentRow.Index).Value & " AND " & "Date = #" & FromDate.ToString("yyyy/MM/dd") & "#"
        row = dtBudgetPrice.Select(SelectSentence)
        If row.Length = 1 Then
            row(0)("Price") = Price
            row(0)("ToBeUpdate") = True
        Else
            InsertPrice(FromDate, Price)
        End If
    End Sub
    Private Function CheckChangesToSave() As Integer
        'Comprobamos si hay Cantidades o precios cambiados
        Dim row() As DataRow
        Dim SelectSentence = "ToBeUpdate = 1"
        row = dtBudgetQty.Select(SelectSentence)
        Dim LineasQty = row.Length
        row = dtBudgetPrice.Select(SelectSentence)
        Dim LineasPrice = row.Length
        If (LineasQty > 0 Or LineasPrice > 0) Then
            Return MsgBox("There are unsaved changes" & LineasQty & LineasPrice & ". Do you want to save them?", MsgBoxStyle.YesNoCancel, "Advise")
        Else
            Return 7 'Equivalente a responder NO
        End If
    End Function
    Private Function SaveChangesOnBudgetQty() As Boolean
        Dim RecordsSaved As Boolean = True
        Dim row() As DataRow
        Dim SelectSentence = "ToBeUpdate = 1"
        row = dtBudgetQty.Select(SelectSentence)
        For rowIndex = 0 To row.Length - 1
            Dim Qty As Double = row(rowIndex)("Qty")
            Dim Dateupd As Date = row(rowIndex)("Date")

            Dim InsertSentence = "REPLACE INTO BudgetQty (IdBudget, IdDeftaParts, Date, Qty, IdQtySourceType) VALUES (" _
                                & IdBudget & Coma _
                                & row(rowIndex)("IdDeftaParts") & Coma _
                                & "'" & Dateupd.ToString("yyyy/MM/dd", CultureInfo.CreateSpecificCulture("en-US")) & "'" & Coma _
                                & Qty.ToString("G2", CultureInfo.CreateSpecificCulture("en-US")) & Coma _
                                & "2" _
                                & ")"
            RecordsSaved = DataBaseUpdate(InsertSentence)
            If (RecordsSaved) Then
                row(rowIndex)("ToBeUpdate") = 0
            Else
                Exit For
            End If
        Next
        Return RecordsSaved
    End Function
    Private Function SaveChangesOnBudgetPrice() As Boolean
        Dim RecordsSaved As Boolean = True
        Dim row() As DataRow
        Dim SelectSentence = "ToBeUpdate = 1"
        row = dtBudgetPrice.Select(SelectSentence)
        For rowIndex = 0 To row.Length - 1
            Dim Price As Double = row(rowIndex)("Price")
            Dim Dateupd As Date = row(rowIndex)("Date")

            Dim InsertSentence = "REPLACE INTO BudgetPrice (IdBudget, IdDeftaParts, Date, Price, IdPriceSourceType) VALUES (" _
                                & IdBudget & Coma _
                                & row(rowIndex)("IdDeftaParts") & Coma _
                                & "'" & Dateupd.ToString("yyyy/MM/dd", CultureInfo.CreateSpecificCulture("en-US")) & "'" & Coma _
                                & Price.ToString("G6", CultureInfo.CreateSpecificCulture("en-US")) & Coma _
                                & "2" _
                                & ")"
            RecordsSaved = DataBaseUpdate(InsertSentence)
            If (RecordsSaved) Then
                row(rowIndex)("ToBeUpdate") = 0
            Else
                Exit For
            End If

        Next
        Return RecordsSaved
    End Function
    Private Function DataBaseUpdate(Sentence As String) As Boolean
        Try
            Dim conString As String = ""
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

    Private Sub dgvBudgetQty_CellValueChanged(sender As Object, e As DataGridViewCellEventArgs) Handles dgvBudgetQty.CellValueChanged
        'Marcamos la pendiente de ser actualizada en la bbdd
        dgvBudgetQty.Rows(e.RowIndex).Cells("ToBeUpdate").Value = 1

    End Sub

    Private Sub dgvBudgetPrice_CellValueChanged(sender As Object, e As DataGridViewCellEventArgs) Handles dgvBudgetPrice.CellValueChanged
        'Marcamos la pendiente de ser actualizada en la bbdd

        dgvBudgetPrice.Rows(dgvBudgetPrice.CurrentCell.RowIndex).Cells("ToBeUpdate").Value = 1

    End Sub

    Private Sub dgvBudgetQty_EditingControlShowing(sender As Object, e As DataGridViewEditingControlShowingEventArgs) Handles dgvBudgetQty.EditingControlShowing

        ' Solo debemos editar la columna Qty
        If dgvBudgetQty.CurrentCell.ColumnIndex = dgvBudgetQty.Columns("Qty").Index Then

            'Vinculamos un nuevo campo de texto donde podremos controlar las teclas pulsadas para eviatar errores
            Dim NumericTextBox As System.Windows.Forms.TextBox = TryCast(e.Control, System.Windows.Forms.TextBox)

            If NumericTextBox IsNot Nothing Then
                ' Quitamos el Handles primero para evitar duplidados
                RemoveHandler NumericTextBox.KeyPress, AddressOf NumericTextBox_Keypress
                AddHandler NumericTextBox.KeyPress, AddressOf NumericTextBox_Keypress
            End If

        End If
    End Sub
    Private Sub NumericTextBox_Keypress(ByVal sender As Object, ByVal e As System.Windows.Forms.KeyPressEventArgs)
        ' Obtener caracter  
        Dim caracter As Char = e.KeyChar

        ' comprobar si el caracter es un número o el retroceso  
        If Char.IsDigit(e.KeyChar) OrElse e.KeyChar = "," OrElse e.KeyChar = Chr(8) OrElse e.KeyChar = "." Then ' Chr(8) es Backspace
            ' Si se presiona el punto, lo reemplazamos por una coma
            If e.KeyChar = "." Then
                e.KeyChar = ","
            End If
            ' Si no es un dígito, la coma o el retroceso, lo ignoramos
        Else
            e.Handled = True ' No mostrar el carácter
        End If

    End Sub

    Private Sub dgvBudgetPrice_EditingControlShowing(sender As Object, e As DataGridViewEditingControlShowingEventArgs) Handles dgvBudgetPrice.EditingControlShowing
        ' Solo debemos editar la columna Price
        If dgvBudgetPrice.CurrentCell.ColumnIndex = dgvBudgetPrice.Columns("Price").Index Then

            'Vinculamos un nuevo campo de texto donde podremos controlar las teclas pulsadas para eviatar errores
            Dim NumericTextBox As System.Windows.Forms.TextBox = TryCast(e.Control, System.Windows.Forms.TextBox)

            If NumericTextBox IsNot Nothing Then
                ' Quitamos el Handles primero para evitar duplidados
                RemoveHandler NumericTextBox.KeyPress, AddressOf NumericTextBox_Keypress
                AddHandler NumericTextBox.KeyPress, AddressOf NumericTextBox_Keypress
            End If

        End If
    End Sub

    Private Sub bttCopyScenario_Click(sender As Object, e As EventArgs) Handles bttCopyScenario.Click
        If (cbBudgetScenarios.SelectedIndex <> -1) Then
            Dim SelectSentence = "IdBudget = " & IdBudget
            Dim row() As DataRow = dtBudgetScenarios.Select(SelectSentence)
            FrmBudgetCopyScenario.txtOriginalScenario.Text = "[" & row(0)("IdBudget") & "]  " _
                                               & "[" & row(0)("Version") & "]  " _
                                               & "[" & row(0)("From Date") & "]  "

            FrmBudgetCopyScenario.txtBudgetName.Text = row(0)("Version") & " " & Today().ToString("yyyyMMdd")
            FrmBudgetCopyScenario.txtScenarioDate.Text = row(0)("From Date")
            Dim result As DialogResult = FrmBudgetCopyScenario.ShowDialog()
            LoadBudgetScenarios()

        End If
    End Sub

    Private Sub bttDelete_Click(sender As Object, e As EventArgs) Handles bttDelete.Click
        Dim row() As DataRow
        If IdBudget IsNot Nothing Then
            Dim SelectSentence = "IdBudget = " & IdBudget
            row = dtBudgetScenarios.Select(SelectSentence)
            If (row.Count > 0) Then
                If row(0)("IdStatusType") = 1 Then
                    If MessageBox.Show("Do you want delete the scenario " & row(0)("IdBudget") & " " & row(0)("Version") & " created on date " & row(0)("CreationDate") & "?", "DELETE BUDGET SCENARIO", MessageBoxButtons.YesNo, MessageBoxIcon.Warning) = vbYes Then
                        If (deleteBudgetScenario()) Then
                            InitializeScreen()
                        End If
                    End If
                End If

            End If
        End If

    End Sub
    Private Function deleteBudgetScenario() As Boolean
        Dim result As Boolean = True
        'Borramos cambios de precios y de cantidades aplicados por mes
        Dim Sentence = "DELETE BudgetPriceChangesApp FROM BudgetPriceChangesApp  " _
                            & " INNER JOIN BudgetPriceChanges " _
                                    & " ON BudgetPriceChanges.IdBudgetPriceChanges = BudgetPriceChangesApp.IdBudgetPriceChanges " _
                                    & " AND BudgetPriceChanges.IdBudget = " & IdBudget

        result = DataBaseUpdate(Sentence)
        If (result = False) Then
            MsgBox("Error on delete price changes applicated.", MsgBoxStyle.Critical)
            Return result
        End If

        Sentence = "DELETE BudgetQtyChangesApp FROM BudgetQtyChangesApp  " _
                           & " INNER JOIN BudgetQtyChanges " _
                                   & " ON BudgetQtyChanges.IdBudgetQtyChanges = BudgetQtyChangesApp.IdBudgetQtyChanges " _
                                   & " AND BudgetQtyChanges.IdBudget = " & IdBudget

        result = DataBaseUpdate(Sentence)
        If (result = False) Then
            MsgBox("Error on delete quantities changes applicated.", MsgBoxStyle.Critical)
            Return result
        End If

        'Borramos maestros de cambios de precios y cantidades
        Sentence = "DELETE FROM BudgetPriceChanges  " _
                            & " WHERE BudgetPriceChanges.IdBudget = " & IdBudget

        result = DataBaseUpdate(Sentence)
        If (result = False) Then
            MsgBox("Error on delete master scenario price changes.", MsgBoxStyle.Critical)
            Return result
        End If

        Sentence = "DELETE FROM BudgetQtyChanges  " _
                                   & " WHERE BudgetQtyChanges.IdBudget = " & IdBudget

        result = DataBaseUpdate(Sentence)
        If (result = False) Then
            MsgBox("Error on delete master sceneario quantities changes.", MsgBoxStyle.Critical)
            Return result
        End If

        'Borramos Precios y Cantidades
        Sentence = "DELETE FROM BudgetPrice  " _
                           & " WHERE BudgetPrice.IdBudget = " & IdBudget

        result = DataBaseUpdate(Sentence)
        If (result = False) Then
            MsgBox("Error on delete master price.", MsgBoxStyle.Critical)
            Return result
        End If

        Sentence = "DELETE FROM BudgetQty  " _
                                   & " WHERE BudgetQty.IdBudget = " & IdBudget

        result = DataBaseUpdate(Sentence)
        If (result = False) Then
            MsgBox("Error on delete master quantities.", MsgBoxStyle.Critical)
            Return result
        End If

        'Borramos Volumenes
        Sentence = "DELETE FROM BudgetVolumes  " _
                           & " WHERE BudgetVolumes.IdBudget = " & IdBudget

        result = DataBaseUpdate(Sentence)
        If (result = False) Then
            MsgBox("Error on delete Volumes.", MsgBoxStyle.Critical)
            Return result
        End If

        'Borramos el maestro de scenario
        Sentence = "DELETE FROM BudgetScenarios  " _
                                   & " WHERE BudgetScenarios.IdBudget = " & IdBudget

        result = DataBaseUpdate(Sentence)
        If (result = False) Then
            MsgBox("Error on delete master scenarios.", MsgBoxStyle.Critical)
            Return result
        End If
        Return result
    End Function
    Private Sub InitializeScreen()
        dtBudgetScenarios.Clear()
        dtBudgetParts.Clear()
        dtBudgetPrice.Clear()
        dtBudgetQty.Clear()
        dtBudgetQtyChangesApp.Clear()
        dtBudgetPriceChangesApp.Clear()
        IdBudget = -1
        OldBudgetScenarioIndex = -1
        LoadBudgetScenarios()
        cbBudgetScenarios.ResetText()
    End Sub

    Private Sub bttSaveQty_Click(sender As Object, e As EventArgs) Handles bttSaveQty.Click
        Dim Answer As Int16
        If dtBudgetQty.Rows.Count > 0 Or dtBudgetPrice.Rows.Count > 0 Then
            Answer = CheckChangesToSave()
        End If
        Select Case Answer
            Case 2 'Se ha cancelado el proceso de cambio por el usuario al haber cambios pendientes

                Return
            Case 6 'El usuario quiere grabar los cambios
                'Intentamos grabar los cambios
                Dim RecordsSaved As Boolean = SaveChangesOnBudgetQty()
                If (RecordsSaved) Then
                    RecordsSaved = SaveChangesOnBudgetPrice()
                End If
                'Si no lo conseguimos cancelamos el proceso
                If (RecordsSaved = False) Then
                    MsgBox("The changes could not be saved. Process canceled.", MessageBoxIcon.Error)
                    Return
                End If
        End Select
    End Sub

    Private Sub dgvBudget_MouseClick(sender As Object, e As MouseEventArgs) Handles dgvBudget.MouseClick
        If e.Button = MouseButtons.Right Then
            Dim menu = New System.Windows.Forms.ContextMenuStrip()
            RowId = dgvBudget.HitTest(e.X, e.Y).RowIndex
            ColumnId = dgvBudget.HitTest(e.X, e.Y).ColumnIndex
            If (RowId > -1) Then
                menu.Items.Add("Filter").Name = "Filter"
                menu.Items.Add("Undo Last Filter").Name = "Undo Last Filter"
                menu.Items.Add("Undo All Filters").Name = "Undo All Filters"
            End If
            menu.Show(dgvBudget, e.X, e.Y)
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
                ActiveFilters(LastFilter) = dgvBudget.Columns(ColumnId).Name & " = " & ComillaSimple & dgvBudget.Rows(RowId).Cells(ColumnId).Value.ToString & ComillaSimple

                Dim BindFilter As String = ActiveFilters(0)
                Dim i As Integer = 1
                Do While ActiveFilters(i) <> Nothing And i < ActiveFilters.GetUpperBound(0)
                    BindFilter += " AND " & ActiveFilters(i)
                    i += 1
                Loop
                Dim bsFiltery As New BindingSource
                bsFiltery.DataSource = dtBudgetParts
                bsFiltery.Filter = BindFilter

                If (dgvBudget.RowCount = 0) Then
                    dgvBudget.DataSource = bsFiltery

                Else
                    dgvBudget.DataSource = bsFiltery
                End If
                Refresh_Totals()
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
                    bsFiltery.DataSource = dtBudgetParts
                    bsFiltery.Filter = BindFilter
                    If (dgvBudget.RowCount = 0) Then
                        dgvBudget.DataSource = bsFiltery

                    Else
                        dgvBudget.DataSource = bsFiltery
                    End If
                End If
                Refresh_Totals()
            Case "Undo All Filters"
                For i = 0 To ActiveFilters.GetUpperBound(0)
                    ActiveFilters(i) = ""
                Next
                Dim bsFiltery As New BindingSource
                bsFiltery.DataSource = dtBudgetParts
                bsFiltery.Filter = ""
                If (dgvBudget.RowCount = 0) Then
                    dgvBudget.DataSource = bsFiltery

                Else
                    dgvBudget.DataSource = bsFiltery
                End If
                Refresh_Totals()
        End Select
    End Sub
    Private Sub Refresh_Totals()
        lstTotals.Items.Clear()
        For Each col As DataGridViewColumn In dgvBudget.Columns
            If col.Name Like "*Qty*" Or col.Name Like "*Amount*" Or col.Name Like "*LTA*" Or col.Name Like "*RM*" Or col.Name Like "*TOKEN*" Or col.Name Like "*PRICE*" Or col.Name Like "*TECHNICAL*" Then
                Dim Total As Double = 0
                For Each row As DataGridViewRow In dgvBudget.Rows
                    If row.Visible Then
                        Total += CDbl(row.Cells(col.Name).Value) ' Convierte a Double y suma
                    End If
                Next
                lstTotals.Items.Add(String.Format("{0,20}|{1,20:C2}", col.Name, Math.Round(Total, 2)))
            End If
        Next
    End Sub

    Private Sub dgvBudgetQty_MouseDown(sender As Object, e As MouseEventArgs) Handles dgvBudgetQty.MouseDown
        If e.Button = MouseButtons.Right Then
            Dim menu = New System.Windows.Forms.ContextMenuStrip()
            Dim separator As New ToolStripSeparator()

            If (dgvBudgetQty.RowCount > -1) Then
                menu.Items.Add("Show Volumes").Name = "Volumes"
            End If
            menu.Show(dgvBudgetQty, e.X, e.Y)
            RemoveHandler menu.ItemClicked, AddressOf MenuClickBudgetQty
            AddHandler menu.ItemClicked, AddressOf MenuClickBudgetQty
        End If
    End Sub
    Private Sub MenuClickBudgetQty(sender As Object, e As ToolStripItemClickedEventArgs)
        Select Case e.ClickedItem.Name.ToString
            Case "Volumes"

        End Select
    End Sub

    Private Sub cbBudgetScenarios_KeyUp(sender As Object, e As KeyEventArgs) Handles cbBudgetScenarios.KeyUp

    End Sub
End Class
